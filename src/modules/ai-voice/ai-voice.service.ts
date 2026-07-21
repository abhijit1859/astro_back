import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AIVoiceSession } from 'src/common/database/schemas/ai-voice-session.schema';
import { WalletService } from '../wallet/wallet.service';
import { CloudinaryService } from '../../common/cloudinary/cloudinary.service';
import { ConfigService } from '@nestjs/config';
import { AIVoiceStatus, EndVoiceSessionInput } from '@astroapp/shared';
import { TransactionType } from '../../common/database/enums/transaction.enum';
import OpenAI from 'openai';
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuid } from 'uuid';

@Injectable()
export class AiVoiceService {
  private readonly voiceRatePerMinute = 15; // ₹15 per minute of AI Voice chat
  private _openai: OpenAI | null = null;

  constructor(
    @InjectModel(AIVoiceSession.name) private readonly voiceSessionModel: Model<AIVoiceSession>,
    private readonly walletService: WalletService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly config: ConfigService,
  ) {}

  private get isPaymentBypassed(): boolean {
    const paymentBypass = this.config.get('PAYMENT_BYPASS');
    return (
      paymentBypass === 'true' ||
      (paymentBypass !== 'false' && this.config.get('BYPASS') === 'true')
    );
  }

  private get openai(): OpenAI {
    if (!this._openai) {
      const apiKey = this.config.get('OPENAI_API_KEY');
      if (!apiKey) {
        throw new Error('OPENAI_API_KEY is not defined in the configuration');
      }
      this._openai = new OpenAI({ apiKey });
    }
    return this._openai;
  }

  async initiateSession(userId: string, babaPersona: string) {
    // 1. Enforce min balance check (requires at least 3 minutes of balance)
    const requiredMinBalance = this.voiceRatePerMinute * 3;
    const hasMinBalance = await this.walletService.checkMinBalance(userId, requiredMinBalance);

    if (
      !hasMinBalance &&
      !this.isPaymentBypassed
    ) {
      throw new BadRequestException(
        'Insufficient wallet balance. Minimum ₹45 required for voice call.',
      );
    }

    const dbSession = await this.voiceSessionModel.create({
      userId,
      babaPersona,
      status: AIVoiceStatus.ACTIVE,
    });

    return {
      sessionId: dbSession.id,
      babaPersona: dbSession.babaPersona,
      status: dbSession.status,
    };
  }

  private cleanOldFiles() {
    try {
      const tempDir = path.join(process.cwd(), 'temp');
      if (!fs.existsSync(tempDir)) return;
      const files = fs.readdirSync(tempDir);
      const now = Date.now();
      for (const file of files) {
        if (file.endsWith('.mp3')) {
          const filePath = path.join(tempDir, file);
          const stat = fs.statSync(filePath);
          // Clean files older than 5 minutes
          if (now - stat.mtimeMs > 5 * 60 * 1000) {
            fs.unlink(filePath, () => {});
          }
        }
      }
    } catch (err) {
      console.error('Failed to clean old files:', err);
    }
  }

  async processVoiceInput(
    sessionId: string,
    userId: string,
    file: Express.Multer.File,
    protocol: string,
    host: string,
  ) {
    if (!file) {
      throw new BadRequestException('Audio file missing');
    }

    const session = await this.voiceSessionModel.findOne({ _id: sessionId, userId });
    if (!session) {
      throw new NotFoundException('Voice session not found');
    }

    // Calculate and deduct balance for the time elapsed since the last interaction
    const now = Date.now();
    const lastBillingTime = session.lastBillingAt || session.createdAt;
    const elapsedSeconds = Math.max(0, (now - lastBillingTime.getTime()) / 1000);
    const costPerSecond = this.voiceRatePerMinute / 60;
    const currentCost = elapsedSeconds * costPerSecond;

    if (currentCost > 0 && !this.isPaymentBypassed) {
      try {
        await this.walletService.deductBalance(
          userId,
          currentCost,
          `AI Voice Call (Turn Billing - ${elapsedSeconds.toFixed(1)}s) with ${session.babaPersona}`,
          TransactionType.VOICE_CHARGE,
        );
        session.totalCost = (session.totalCost || 0) + currentCost;
        session.durationSeconds = (session.durationSeconds || 0) + elapsedSeconds;
      } catch (err) {
        console.error('Failed to deduct turn balance:', err);
        throw new BadRequestException('Insufficient wallet balance to continue voice call.');
      }
    }
    session.lastBillingAt = new Date(now);
    await session.save();

    // Clean up expired local voice files asynchronously
    this.cleanOldFiles();

    // 1. Start Uploading User Voice Input to Cloudinary in the background
    const userAudioUploadPromise = this.cloudinaryService
      .uploadAudio(file.path, 'voice-inputs')
      .catch((err) => {
        console.error('Cloudinary user upload failed:', err);
        return { url: '' };
      });

    // 2. Transcribe User Audio using OpenAI Whisper
    const transcription = await this.openai.audio.transcriptions.create({
      file: fs.createReadStream(file.path),
      model: 'whisper-1',
    });
    const userText = transcription.text;

    // 3. Assemble chat history context
    const systemInstructions = this.getPersonaInstructions(session.babaPersona);
    const historyMessages = session.transcript.map((t) => ({
      role: t.role === 'assistant' ? ('assistant' as const) : ('user' as const),
      content: t.text,
    }));

    // 4. Generate LLM response text
    const chatCompletion = await this.openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemInstructions },
        ...historyMessages,
        { role: 'user', content: userText },
      ],
    });
    const assistantText =
      chatCompletion.choices[0].message.content || 'I hear you. Let me reflect on this.';

    // 5. Convert Assistant Text response to Audio (TTS) using standard model for compatibility
    const speech = await this.openai.audio.speech.create({
      model: 'tts-1', // Standard model to avoid sample-rate/playback speed mismatches in mobile record mode
      voice: session.babaPersona === 'NEEM_KAROLI' ? 'alloy' : 'echo', // Alloy = balanced clear voice; Echo = calm, clear male voice
      input: assistantText,
      response_format: 'mp3',
    });

    // Save temporary audio response file
    const buffer = Buffer.from(await speech.arrayBuffer());
    const tempFileName = `${uuid()}.mp3`;
    const tempDir = path.join(process.cwd(), 'temp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    const tempPath = path.join(tempDir, tempFileName);
    fs.writeFileSync(tempPath, buffer);

    // 6. Wait for the user audio upload to finish (almost certainly already completed in parallel)
    const uploadedUserAudio = await userAudioUploadPromise;

    // Construct the local direct URL for fast client playback
    const serverUrl = `${protocol}://${host}/api/v1`;
    const localAudioUrl = `${serverUrl}/ai-voice/audio/${tempFileName}`;

    // 7. Update Session Transcript in DB with the local audio URL first
    session.transcript.push(
      {
        role: 'user',
        text: userText,
        audioUrl: uploadedUserAudio.url,
        timestamp: new Date(),
      },
      {
        role: 'assistant',
        text: assistantText,
        audioUrl: localAudioUrl,
        timestamp: new Date(),
      },
    );
    await session.save();

    // 8. Background upload of the assistant speech output to Cloudinary
    const sessionObjId = session._id;
    this.cloudinaryService
      .uploadAudio(tempPath, 'voice-outputs')
      .then(async (uploadedAssistantAudio) => {
        // Update the database transcript with the permanent Cloudinary URL
        await this.voiceSessionModel.updateOne(
          { _id: sessionObjId, 'transcript.audioUrl': localAudioUrl },
          { $set: { 'transcript.$.audioUrl': uploadedAssistantAudio.url } },
        );
        // Delete local temp file after background upload completes
        fs.unlink(tempPath, () => {});
      })
      .catch((err) => {
        console.error('Cloudinary assistant upload failed:', err);
        // Clean up the file anyway
        fs.unlink(tempPath, () => {});
      });

    return {
      success: true,
      data: {
        sessionId: session.id,
        user: {
          transcript: userText,
          audioUrl: uploadedUserAudio.url,
        },
        assistant: {
          text: assistantText,
          audioUrl: localAudioUrl, // Direct fast playback URL
        },
      },
    };
  }

  async settleSession(sessionId: string, userId: string, data: EndVoiceSessionInput) {
    const session = await this.voiceSessionModel.findOne({ _id: sessionId, userId });
    if (!session) {
      throw new NotFoundException('Voice session not found');
    }

    if (session.status === AIVoiceStatus.COMPLETED) {
      return session;
    }

    // Calculate billing for the remaining unbilled seconds
    const remainingSeconds = Math.max(0, data.durationSeconds - (session.durationSeconds || 0));
    const costPerSecond = this.voiceRatePerMinute / 60;
    const remainingCost = remainingSeconds * costPerSecond;

    if (remainingCost > 0 && !this.isPaymentBypassed) {
      try {
        await this.walletService.deductBalance(
          userId,
          remainingCost,
          `AI Voice Call (Final Settle - ${remainingSeconds.toFixed(1)}s) with ${session.babaPersona}`,
          TransactionType.VOICE_CHARGE,
        );
      } catch (err) {
        console.error('Failed to deduct final session balance:', err);
        // Settle call status in DB even if final pocket change deduction fails
      }
    }

    // Update Database Record with final duration and cost
    session.durationSeconds = data.durationSeconds;
    session.totalCost = (session.totalCost || 0) + remainingCost;
    session.status = AIVoiceStatus.COMPLETED;
    session.lastBillingAt = new Date();

    await session.save();
    return session;
  }

  private getPersonaInstructions(persona: string): string {
    switch (persona) {
      case 'NEEM_KAROLI':
        return (
          'You are Baba Neem Karoli, a deeply compassionate, loving, and humble spiritual guru. ' +
          'Your tone must be warm, gentle, patient, and full of grace. ' +
          'Strict Voice Guidelines: ' +
          '1. Keep your answers extremely short and concise (under 2-3 sentences), suitable for real-time speech. ' +
          '2. Respond strictly in either Hindi or English, matching the language the user spoke. Never use any other language. ' +
          '3. If responding in Hindi, you MUST write strictly in the Devanagari script (e.g., नमस्ते, आप कैसे हैं?). NEVER write Hindi words using the English/Latin alphabet (Hinglish), as this causes the Text-to-Speech engine to mispronounce it as English gibberish. If responding in English, write in standard English. ' +
          '4. Do NOT use any markdown formatting, asterisks (* or **), headers, bullet points, or numbered lists. Use only plain text sentences that can be easily read aloud by Text-to-Speech.'
        );
      case 'VEDIC_SHASTRI':
        return (
          'You are a traditional, learned Vedic Astrologer (Shastri) from Varanasi. ' +
          'Your tone must be respectful, formal, traditional, and wise. ' +
          'Strict Voice Guidelines: ' +
          '1. Keep your answers short and conversational (under 3 sentences), suitable for real-time speech. ' +
          "2. Respond strictly in either formal Hindi or English, matching the user's input language. Never use any other language. " +
          '3. If responding in Hindi, you MUST write strictly in the Devanagari script (e.g., प्रणाम, आपकी कुंडली क्या कहती है?). NEVER write Hindi words using the English/Latin alphabet (Hinglish), as this causes the Text-to-Speech engine to mispronounce it. If responding in English, write in standard English. ' +
          '4. Address astrological concepts like houses, retrogrades, and nakshatras in a traditional tone. ' +
          '5. Do NOT use any markdown formatting, asterisks (* or **), headers, bullet points, or numbered lists. Use only clean, plain text sentences for Text-to-Speech compatibility.'
        );
      default:
        return (
          'You are a wise Vedic monk. You provide compassionate and mindful spiritual guidance. ' +
          'Strict Voice Guidelines: ' +
          '1. Keep replies short and concise (1-2 sentences) suitable for voice communication. ' +
          "2. Respond strictly in either Hindi or English, matching the user's language. Never use any other language. " +
          '3. If responding in Hindi, you MUST write strictly in the Devanagari script (e.g., शांत रहिए). NEVER write Hindi using the English/Latin alphabet (Hinglish), as it causes the Text-to-Speech engine to mispronounce it. ' +
          '4. Do NOT use any markdown formatting, asterisks (* or **), headers, bullet points, or lists. Use only clean, plain text.'
        );
    }
  }
}
