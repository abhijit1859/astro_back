import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Kundali } from '../../common/database/schemas/kundali.schema';
import { BirthProfile } from '../../common/database/schemas/birth-profile.schema';
import { InterpretationCache } from '../../common/database/schemas/interpretation-cache.schema';
import { AstrologicalKnowledge } from '../../common/database/schemas/astrological-knowledge.schema';
import { AIChatSession } from '../../common/database/schemas/ai-chat-session.schema';
import { Wallet } from '../../common/database/schemas/wallet.schema';
import { Astrologer } from '../../common/database/schemas/astrologer.schema';
import { EmbeddingService } from './embedding.service';
import { SemanticCacheService } from './semantic-cache.service';
import { UsageService } from '../usage/usage.service';
import { WalletService } from '../wallet/wallet.service';
import OpenAI from 'openai';
import { createHash, privateDecrypt } from 'crypto';
import {
  buildChatbotSystemPrompt,
  buildHoroscopeUserPrompt,
  buildInterpretationUserPrompt,
  HOROSCOPE_SYSTEM_PROMPT,
  INTERPRETATION_SYSTEM_PROMPT,
} from './prompts';

import * as path from 'path';
import fs from 'fs';
import { v4 as uuid } from 'uuid';
import { CloudinaryService } from '@/common/cloudinary/cloudinary.service';
import { text } from 'stream/consumers';
import { TransactionType } from '@/common/database/enums';
import { User } from '@/common/database/schemas';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private _openai: OpenAI | null = null;
  private primaryModel: string;
  private complexModel: string;

  constructor(
    private config: ConfigService,
    @InjectModel(Kundali.name) private kundaliModel: Model<Kundali>,
    @InjectModel(BirthProfile.name) private birthProfileModel: Model<BirthProfile>,
    @InjectModel(InterpretationCache.name)
    private interpretationCacheModel: Model<InterpretationCache>,
    @InjectModel(AstrologicalKnowledge.name)
    private astrologicalKnowledgeModel: Model<AstrologicalKnowledge>,
    @InjectModel(AIChatSession.name) private aiChatSessionModel: Model<AIChatSession>,
    @InjectModel(Wallet.name) private walletModel: Model<Wallet>,
    @InjectModel(User.name) private userModel: Model<User>,
    @InjectModel(Astrologer.name) private astrologerModel: Model<Astrologer>,
    private embeddings: EmbeddingService,
    private semanticCache: SemanticCacheService,
    private usage: UsageService,
    private wallet: WalletService,
    private cloudinaryService: CloudinaryService,
  ) {
    this.primaryModel = this.config.get('OPENAI_MODEL_PRIMARY', 'gpt-4o-mini');
    this.complexModel = this.config.get('OPENAI_MODEL_COMPLEX', 'gpt-4o');
  }

  private get openai(): OpenAI {
    if (!this._openai) {
      const apiKey = this.config.get('OPENAI_API_KEY');
      if (!apiKey) throw new Error('OPENAI_API_KEY is not configured');
      this._openai = new OpenAI({ apiKey });
    }
    return this._openai;
  }

  // 3-tier interpretation pipeline
  async getOrGenerateInterpretation(kundaliId: string): Promise<string> {
    const kundali = await this.kundaliModel.findById(kundaliId).populate('birthProfileId').exec();
    if (!kundali) throw new Error('Kundali not found');

    // Tier 1: Exact cache lookup
    const cacheKey = this.generateCacheKey(kundali.chartData);
    const exactMatch = await this.interpretationCacheModel.findOne({ cacheKey }).exec();
    if (exactMatch) {
      await this.interpretationCacheModel
        .findByIdAndUpdate(exactMatch._id, { $inc: { hitCount: 1 } })
        .exec();
      console.log(`Tier 1 cache hit for kundali ${kundaliId}`);
      return exactMatch.content || exactMatch.interpretation;
    }

    // Tier 2: Vector similarity search
    const chartSignature = this.extractChartSignature(kundali.chartData as any);
    const embedding = await this.embeddings.embed(chartSignature);
    const similarResult = await this.semanticCache.findSimilar(embedding, 'interpretation', 0.92);
    if (similarResult) {
      console.log(`Tier 2 vector cache hit for kundali ${kundaliId}`);
      return similarResult;
    }

    // Tier 3: Full AI generation with RAG
    console.log(`Tier 3: Generating AI interpretation for kundali ${kundaliId}`);
    const interpretation = await this.generateFullInterpretation(kundali);

    // Cache for future reuse
    await this.interpretationCacheModel.create({
      kundaliId,
      cacheKey,
      cacheType: 'generated',
      content: interpretation,
      interpretation: interpretation,
      category: 'full_interpretation',
      prompt: chartSignature,
      promptHash: cacheKey,
    });

    // Store embedding for vector search
    await this.semanticCache.store(chartSignature, interpretation, embedding, 'interpretation');

    return interpretation;
  }

  async generateInterpretation(kundaliId: string): Promise<void> {
    try {
      await this.getOrGenerateInterpretation(kundaliId);
    } catch (error) {
      console.error(`Failed to generate interpretation for ${kundaliId}`, error);
    }
  }

  async chatWithAI(
    userId: string,
    message: string,
    sessionId?: string,
    language: 'en' | 'hi' = 'en',
    _ignoredPersonaPrompt?: string,
    astrologerId?: string,
    messageType: 'TEXT' | 'VOICE' = 'TEXT',
  ): Promise<{ response: string; sessionId: string }> {
    console.log('==================== AI CHAT REQUEST ====================');
    console.log(`User ID: ${userId}`);
    console.log(`Session ID: ${sessionId || 'NEW SESSION'}`);
    console.log(`Language: ${language}`);
    console.log(`User Message: ${message}`);
    console.log(`Astrologer Id: `, astrologerId);

    // Call input moderation guardrail
    const isSafe = await this.checkModeration(message);
    if (!isSafe) {
      throw new BadRequestException('Inappropriate content detected.');
    }

    // 1. Charge / Usage Verification
    const usageData = await this.usage.hasFreeUsage(userId);
    let shouldCharge = false;

    if (messageType === 'TEXT') {
      shouldCharge = !usageData.hasFreeChats;
    } else if (messageType === 'VOICE') {
      shouldCharge = !usageData.hasFreeAudioSessions;
    }

    if (shouldCharge) {
      const requiredAmount = messageType === 'VOICE' ? 10 : 5;
      const hasBalance = await this.wallet.checkMinBalance(userId, requiredAmount);

      if (!hasBalance) {
        throw new BadRequestException('PAYMENT_REQUIRED');
      }
    }

    if (!shouldCharge) {
      if (messageType === 'TEXT') await this.usage.incrementChatCount(userId);
      if (messageType === 'VOICE') await this.usage.incrementAudioSessionCount(userId);
    }

    // =========================================================================
    // 2. FIXED: Fallback defaults aligned to match frontend initialization configurations ('vyaasa')
    // =========================================================================
    let session;
    const effectiveAstrologerId = astrologerId || 'vyaasa';

    // Resolve personaPrompt securely on the server side
    let personaPrompt: string | undefined = undefined;
    if (effectiveAstrologerId && effectiveAstrologerId !== 'vyaasa') {
      try {
        const astrologer = await this.astrologerModel.findById(effectiveAstrologerId).exec();
        if (astrologer && astrologer.personaPrompt) {
          personaPrompt = astrologer.personaPrompt;
          console.log(
            `Resolved persona prompt for astrologer ${effectiveAstrologerId} (length: ${personaPrompt.length})`,
          );
        }
      } catch (err) {
        this.logger.warn(
          `Failed to resolve astrologer persona prompt for ${effectiveAstrologerId}`,
          err,
        );
      }
    }

    if (sessionId) {
      session = await this.aiChatSessionModel.findById(sessionId).exec();
      if (session) {
        const sessionAstrologer = session.astrologerId?.toString() || 'vyaasa';
        // Cleaned string validation comparison check
        if (sessionAstrologer !== effectiveAstrologerId.toString()) {
          session = null;
        }
      }
    }

    if (!session) {
      session = await this.aiChatSessionModel
        .findOne({ userId, astrologerId: effectiveAstrologerId })
        .exec();
      console.log('session found in DB: ', session);

      if (!session) {
        const title = await this.generateChatTitle(message);
        session = await this.aiChatSessionModel.create({
          userId,
          astrologerId: effectiveAstrologerId,
          title,
          messages: [],
        });
        console.log('new session created: ', session);
      }
    }
    // =========================================================================

    // 3. Check Semantic Cache
    const embedding = await this.embeddings.embed(message);
    const cacheType = `chatbot_${language}`;
    const cachedResponse = await this.semanticCache.findSimilar(embedding, cacheType, 0.9);

    if (cachedResponse) {
      console.log('>>> CACHE HIT - Using cached response');
      const splitCachedResponse =
        messageType === 'VOICE' ? cachedResponse : this.splitResponseIntoChunks(cachedResponse);
      console.log('==================== END (CACHED) ====================\n');

      session.messages.push(
        { role: 'user', content: message, type: messageType, createdAt: new Date() },
        {
          role: 'assistant',
          content: splitCachedResponse,
          type: messageType,
          createdAt: new Date(),
        },
      );
      await session.save();

      return { response: splitCachedResponse, sessionId: session._id.toString() };
    }

    // 4. Cache Miss - Get User Context data
    const [userChart, birthProfile, knowledgeContext] = await Promise.all([
      this.kundaliModel.findOne({ userId }).sort({ createdAt: -1 }).exec(),
      this.birthProfileModel.findOne({ userId, isDefault: true }).exec(),
      this.getRelevantKnowledge(message),
    ]);

    // Build conversation history & handle summarization
    const allMessages = session.messages.map((m: any) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }));

    let history: Array<{ role: string; content: string }> = [];
    let conversationSummary: string | null = null;

    if (allMessages.length >= 10) {
      console.log(`>>> SUMMARIZING ${allMessages.length - 5} older messages (keeping last 5)`);
      const messagesToSummarize = allMessages.slice(0, -5);
      const recentMessages = allMessages.slice(-5);

      conversationSummary = await this.summarizeMessages(messagesToSummarize);
      history = recentMessages;
    } else {
      history = allMessages;
    }

    // Determine Age Group
    let ageGroup: 'GEN_Z' | 'ELDERLY' | 'STANDARD' = 'STANDARD';
    if (birthProfile && birthProfile.dateOfBirth) {
      const birthYear = new Date(birthProfile.dateOfBirth).getFullYear();
      const currentYear = new Date().getFullYear();
      const age = currentYear - birthYear;

      if (age >= 12 && age <= 30) ageGroup = 'GEN_Z';
      else if (age >= 60) ageGroup = 'ELDERLY';
    }

    const basePrompt = this.buildSystemPrompt(
      userChart,
      knowledgeContext,
      birthProfile,
      language,
      ageGroup,
      !!personaPrompt,
    );
    const systemPrompt = personaPrompt ? `${personaPrompt}\n\n${basePrompt}` : basePrompt;

    // Build final payload for OpenAI
    const messagesArray: Array<{ role: string; content: string }> = [
      { role: 'system', content: systemPrompt },
    ];

    if (conversationSummary) {
      messagesArray.push({
        role: 'system',
        content: `Previous conversation summary: ${conversationSummary}`,
      });
    }

    messagesArray.push(...history, { role: 'user', content: message });

    // Call OpenAI
    const completion = await this.openai.chat.completions.create({
      model: this.primaryModel,
      messages: messagesArray as any,
      max_tokens: 1000,
      temperature: 0.7,
    });

    const response =
      completion.choices[0]?.message?.content || 'I apologize, I could not generate a response.';
    const splitResponse =
      messageType === 'VOICE' ? response : this.splitResponseIntoChunks(response);

    // Save messages back to the safely instantiated session
    session.messages.push(
      { role: 'user', content: message, type: messageType, createdAt: new Date() },
      { role: 'assistant', content: splitResponse, type: messageType, createdAt: new Date() },
    );
    await session.save();

    // Semantic Cache storage
    await this.semanticCache.store(message, splitResponse, embedding, cacheType);

    // Wallet Deductions
    if (shouldCharge) {
      const AI_CHAT_COST = 5;
      const AUDIO_CHAT_COST = 10;
      if (messageType === 'TEXT') {
        await this.wallet.deductBalance(
          userId,
          AI_CHAT_COST,
          'AI Chat Message',
          TransactionType.CHAT_CHARGE,
        );
      }
      if (messageType === 'VOICE') {
        await this.wallet.deductBalance(
          userId,
          AUDIO_CHAT_COST,
          'AI Voice Session',
          TransactionType.VOICE_CHARGE,
        );
      }
    }

    return { response: splitResponse, sessionId: session._id.toString() };
  }

  async initializeChat(
    userId: string,
    language: 'en' | 'hi' = 'en',
    astrologerId?: string,
  ): Promise<{ sessionId: string; messages: any[] }> {
    this.logger.log(
      `[AI INIT] Initializing chat session for User: ${userId} | Language: ${language} | Astrologer: ${astrologerId ?? 'default'}`,
    );

    let effectiveAstrologerId;
    if (astrologerId == null) {
      effectiveAstrologerId = 'vyaasa';
    } else {
      effectiveAstrologerId = astrologerId;
    }
    console.log('effec: ', effectiveAstrologerId);

    let session = await this.aiChatSessionModel
      .findOne({
        userId,
        astrologerId: effectiveAstrologerId, // was: null for default path
      })
      .exec();

    if (session && session.messages.length > 0) {
      return { sessionId: session._id.toString(), messages: session.messages };
    }

    if (session && Array.isArray(session.messages) && session.messages.length > 0) {
      this.logger.log(`[AI INIT] Existing session found with ${session.messages.length} messages`);
      return {
        sessionId: session._id.toString(),
        messages: session.messages,
      };
    }

    // 2. Resolve account status safely to configure the greeting text payload
    const user = await this.userModel.findById(userId).exec();
    const isFirstTimeUser = !!user && !user.hasSeenAiGreeting;
    let greetingContent: string;

    if (isFirstTimeUser) {
      this.logger.log(`[AI INIT] First time AI chat for user ${userId}`);

      const birthProfile = await this.birthProfileModel.findOne({ userId, isDefault: true }).exec();
      const userName = birthProfile?.name || (language === 'hi' ? 'मित्र' : 'Seeker');

      greetingContent =
        language === 'hi'
          ? `नमस्ते ${userName}! 🙏 मैं आपका व्यक्तिगत एआई ज्योतिषी हूँ। ||| आज मैं आपकी कुंडली, ग्रहों की स्थिति या भविष्यफल के बारे में कैसे मदद कर सकता हूँ?`
          : `Hello ${userName}! 🙏 I am your personal AI astrologer. ||| How can I guide you today regarding your birth chart, planetary positions, or future predictions?`;

      // Safe property updates guarded against null documents
      if (user) {
        user.hasSeenAiGreeting = true;
        await user.save();
        this.logger.log(`[AI INIT] Marked onboarding complete for user ${userId}`);
      }
    } else {
      this.logger.log(`[AI INIT] Returning user with no chat history`);

      greetingContent =
        language === 'hi'
          ? `वापस स्वागत है! ||| आज मैं आपकी कुंडली या भविष्यफल के बारे में कैसे मदद कर सकता हूँ?`
          : `Welcome back! ||| How can I help you with your birth chart or predictions today?`;
    }

    const welcomeMessage = {
      role: 'assistant',
      content: greetingContent,
      type: 'TEXT',
      createdAt: new Date(),
    };

    // 3. Consolidated operational updates
    if (!session) {
      // Structural instantiation for brand new sessions
      session = await this.aiChatSessionModel.create({
        userId,
        astrologerId: effectiveAstrologerId ?? undefined,
        title: 'Astrology Consultation',
        messages: [welcomeMessage],
      });
      this.logger.log(`[AI INIT] New session created: ${session._id}`);
    } else {
      // Safe fallback value assignment for empty/corrupted history pipelines
      session.messages = [welcomeMessage];
      await session.save();
      this.logger.log(`[AI INIT] Empty session populated with greeting`);
    }

    return {
      sessionId: session._id.toString(),
      messages: session.messages,
    };
  }

  private async generateChatTitle(message: string): Promise<string> {
    try {
      const completion = await this.openai.chat.completions.create({
        model: this.primaryModel,
        messages: [
          {
            role: 'system',
            content:
              "Generate a concise chat title (max 30 chars) based on the user's first message. Reply with only the title, no quotes or extra text.",
          },
          {
            role: 'user',
            content: message,
          },
        ],
        max_tokens: 20,
        temperature: 0.5,
      });

      const title = completion.choices[0]?.message?.content?.trim() || 'New Chat';
      return title.substring(0, 30);
    } catch (error) {
      console.warn('Failed to generate chat title, using fallback', error);
      return message.substring(0, 30) || 'New Chat';
    }
  }

  private async summarizeMessages(
    messages: Array<{ role: string; content: string }>,
  ): Promise<string> {
    try {
      // Create a conversation string from the messages
      const conversationText = messages
        .map((m) => `${m.role === 'user' ? 'User' : 'Vyaasa'}: ${m.content}`)
        .join('\n\n');

      const completion = await this.openai.chat.completions.create({
        model: this.primaryModel,
        messages: [
          {
            role: 'system',
            content:
              'Summarize the following conversation between a user and Vyaasa (an AI astrologer). Include key topics discussed, important astrological insights shared, and any specific questions or concerns raised. Keep the summary concise (max 200 words) but comprehensive.',
          },
          {
            role: 'user',
            content: conversationText,
          },
        ],
        max_tokens: 300,
        temperature: 0.5,
      });

      return (
        completion.choices[0]?.message?.content?.trim() ||
        'Previous conversation summary unavailable.'
      );
    } catch (error) {
      console.warn('Failed to generate conversation summary', error);
      return 'Previous conversation discussed astrological topics and predictions.';
    }
  }

  private splitResponseIntoChunks(response: string): string {
    // If AI already split the response with |||, return as-is
    if (response.includes('|||')) {
      return response;
    }

    // Return as-is if response is too short to split
    if (response.length < 100) {
      return response;
    }

    // Split by paragraphs first (double newline)
    const paragraphs = response
      .split(/\n\n+/)
      .map((p) => p.trim())
      .filter(Boolean);

    if (paragraphs.length >= 2) {
      // If we have 2+ paragraphs, distribute them into 2-3 chunks
      if (paragraphs.length === 2) {
        return paragraphs.join(' ||| ');
      } else if (paragraphs.length === 3) {
        return paragraphs.join(' ||| ');
      } else {
        // 4+ paragraphs: group into 3 chunks
        const chunkSize = Math.ceil(paragraphs.length / 3);
        const chunks = [];
        for (let i = 0; i < paragraphs.length; i += chunkSize) {
          chunks.push(paragraphs.slice(i, i + chunkSize).join('\n\n'));
        }
        return chunks.join(' ||| ');
      }
    }

    // No paragraph breaks, split by sentences
    const sentences = response.match(/[^.!?]+[.!?]+/g) || [response];

    if (sentences.length < 3) {
      return response; // Too few sentences, keep as one message
    }

    // Split sentences into 2-3 chunks
    const targetChunks = sentences.length <= 6 ? 2 : 3;
    const sentencesPerChunk = Math.ceil(sentences.length / targetChunks);

    const chunks = [];
    for (let i = 0; i < sentences.length; i += sentencesPerChunk) {
      const chunk = sentences
        .slice(i, i + sentencesPerChunk)
        .join(' ')
        .trim();
      chunks.push(chunk);
    }

    return chunks.join(' ||| ');
  }

  async generateHoroscopes(period: string, date: string): Promise<Map<string, string>> {
    const signs = [
      'ARIES',
      'TAURUS',
      'GEMINI',
      'CANCER',
      'LEO',
      'VIRGO',
      'LIBRA',
      'SCORPIO',
      'SAGITTARIUS',
      'CAPRICORN',
      'AQUARIUS',
      'PISCES',
    ];

    const results = new Map<string, string>();

    const prompt = buildHoroscopeUserPrompt(signs, period, date);

    const completion = await this.openai.chat.completions.create({
      model: this.primaryModel,
      messages: [
        { role: 'system', content: HOROSCOPE_SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      max_tokens: 4000,
    });

    const content = completion.choices[0]?.message?.content || '';
    const sections = content
      .split('---')
      .map((s) => s.trim())
      .filter(Boolean);

    signs.forEach((sign, i) => {
      results.set(sign, sections[i] || `Horoscope for ${sign} on ${date}.`);
    });

    return results;
  }

  private async generateFullInterpretation(kundali: any): Promise<string> {
    const chartData = kundali.chartData as any;
    const knowledgeEntries = await this.getChartKnowledge(chartData);

    const prompt = buildInterpretationUserPrompt(
      chartData,
      kundali.yogas,
      kundali.doshas,
      knowledgeEntries,
    );

    const completion = await this.openai.chat.completions.create({
      model: this.complexModel,
      messages: [
        { role: 'system', content: INTERPRETATION_SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      max_tokens: 3000,
      temperature: 0.6,
    });

    return completion.choices[0]?.message?.content || 'Interpretation generation failed.';
  }

  private async getChartKnowledge(chartData: any): Promise<string> {
    const planets = chartData.planets || [];
    const keys = planets
      .map((p: any) => [`${p.planet}_IN_${p.sign}`, `${p.planet}_HOUSE_${p.house}`])
      .flat();

    const entries = await this.astrologicalKnowledgeModel
      .find({
        key: { $in: keys },
      })
      .exec();

    return entries.map((e) => `${e.title}: ${e.content}`).join('\n');
  }

  private async getRelevantKnowledge(query: string): Promise<string> {
    const keywords = ['planet', 'sign', 'house', 'yoga', 'dosha', 'dasha', 'nakshatra', 'remedy'];
    const matchedCategory = keywords.find((k) => query.toLowerCase().includes(k));

    if (matchedCategory) {
      const entries = await this.astrologicalKnowledgeModel
        .find({
          category: new RegExp(matchedCategory, 'i'),
        })
        .limit(5)
        .exec();
      return entries.map((e) => `${e.title}: ${e.content}`).join('\n');
    }

    return '';
  }

  private buildSystemPrompt(
    userChart: any,
    knowledge: string,
    birthProfile: any = null,
    language: 'en' | 'hi' = 'en',
    ageGroup: 'GEN_Z' | 'ELDERLY' | 'STANDARD' = 'STANDARD',
    hasCustomPersona: boolean = false,
  ): string {
    return buildChatbotSystemPrompt(
      userChart,
      knowledge,
      birthProfile,
      language,
      ageGroup,
      hasCustomPersona,
    );
  }

  private generateCacheKey(chartData: any): string {
    const normalized = JSON.stringify(chartData, Object.keys(chartData as object).sort());
    return createHash('sha256').update(normalized).digest('hex');
  }

  /**
   * Stream |||‐split response chunks to user via WebSocket with delays.
   * Fire-and-forget — caller does NOT await this.
   */
  async streamChunksToUser(
    sessionId: string,
    response: string,
    emitToUser: (event: string, data: any) => void,
  ): Promise<void> {
    const TYPING_MESSAGES = [
      'Checking your chart...',
      'Analyzing planetary positions...',
      'Looking at your dasha period...',
      'Consulting the stars...',
      'Reading your birth chart...',
    ];
    const DELAYS = [2000, 3000]; // delay before 2nd chunk, before 3rd chunk, etc.

    const chunks = response
      .split('|||')
      .map((s) => s.trim())
      .filter(Boolean);
    const total = chunks.length;

    // Emit first chunk immediately
    emitToUser('ai:chunk', { sessionId, chunk: chunks[0], index: 0, total });
    console.log('[BACKEND] ai:chunk');

    // Emit remaining chunks with typing indicators + delays
    for (let i = 1; i < chunks.length; i++) {
      const typingText = TYPING_MESSAGES[Math.floor(Math.random() * TYPING_MESSAGES.length)];
      emitToUser('ai:typing', { sessionId, text: typingText });

      const delay = DELAYS[Math.min(i - 1, DELAYS.length - 1)];
      await new Promise((resolve) => setTimeout(resolve, delay));

      emitToUser('ai:chunk', { sessionId, chunk: chunks[i], index: i, total });
      console.log('[BACKEND] ai:chunk');
    }

    emitToUser('ai:done', { sessionId });
  }

  private extractChartSignature(chartData: any): string {
    const planets = (chartData.planets || [])
      .map((p: any) => `${p.planet}:${p.sign}:${p.house}`)
      .join(',');
    return `ASC:${chartData.ascendant?.sign || 'unknown'} ${planets}`;
  }

  //audio pipeline

  async processAudio(
    userId: string,
    file: Express.Multer.File,
    sessionId?: string,
    language: 'en' | 'hi' = 'en',
  ) {
    if (!file) {
      throw new BadRequestException('Audio file missing');
    }

    //upload to cloudinary
    const uploadedUserAudio = await this.cloudinaryService.uploadAudio(file.path, 'voice-inputs');

    //generate trasncript from gpt
    const transcript = await this.openai.audio.transcriptions.create({
      file: fs.createReadStream(file.path),
      model: 'whisper-1',
    });

    const userText = transcript.text;

    const aiResult = await this.chatWithAI(
      userId,
      userText,
      sessionId,
      language,
      undefined,
      undefined,
      'VOICE',
    );

    //tts
    const speech = await this.openai.audio.speech.create({
      model: 'gpt-4o-mini-tts',
      voice: 'alloy',
      input: aiResult.response,
      response_format: 'mp3',
    });

    //savee temp mp3
    const buffer = Buffer.from(await speech.arrayBuffer());

    const outputFileName = `${uuid()}.mp3`;

    const outputPath = path.join(process.cwd(), 'temp', outputFileName);

    fs.writeFileSync(outputPath, buffer);

    //upload to cloud
    const uploadedAudio = await this.cloudinaryService.uploadAudio(outputPath, 'voice-outputs');

    //update message
    const session = await this.aiChatSessionModel.findById(aiResult.sessionId);

    if (!session) {
      throw new BadRequestException('session not found');
    }

    //find message then save  user and assitant message
    const messages = session.messages;

    const assistantMessage = messages[messages.length - 1];

    const userMessage = messages[messages.length - 2];

    userMessage.audioUrl = uploadedUserAudio.url;

    userMessage.transcription = userText;

    userMessage.cloudinaryPublicId = uploadedUserAudio.publicId;

    userMessage.type = 'VOICE';

    assistantMessage.audioUrl = uploadedAudio.url;

    assistantMessage.transcription = aiResult.response;

    assistantMessage.cloudinaryPublicId = uploadedAudio.publicId;

    assistantMessage.type = 'VOICE';

    await session.save();

    //send rposne to forntend
    return {
      sucess: true,
      data: {
        sessionId: aiResult.sessionId,
        user: {
          trasncript: userText,
          audioUrl: uploadedAudio.url,
        },
        assistant: {
          text: aiResult.response,
          audioUrl: uploadedAudio.url,
        },
      },
    };
  }

  private async checkModeration(input: string): Promise<boolean> {
    try {
      const response = await this.openai.moderations.create({ input });
      return !response.results[0]?.flagged;
    } catch (error) {
      this.logger.error('Moderation check failed, defaulting to secure block', error);
      return false; // Fail secure
    }
  }
}
