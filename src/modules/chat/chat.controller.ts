import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  UseGuards,
  Query,
  UploadedFile,
  UseInterceptors,
  Logger,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '../../common/database/enums/user.enum';
import { ChatService } from './chat.service';
import { ChatGateway } from './gateway/chat.gateway';
import { AiService } from '../ai/ai.service';
import { NotificationsService } from '../notifications/notifications.service';
import { audioMulterConfig } from '@/common/multer/multer.config';
import { NotificationType } from '@astroapp/shared';

import { SendAiMessageDto } from './dto/send-ai-message.dto';

@ApiTags('Chat')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('chat')
export class ChatController {
  private readonly logger = new Logger(ChatController.name);

  constructor(
    private readonly chatService: ChatService,
    private readonly aiService: AiService,
    private readonly chatGateway: ChatGateway,
    private readonly notificationsService: NotificationsService,
  ) {}

  @Post('request')
  @ApiOperation({ summary: 'Request a chat session with an astrologer' })
  async requestChat(@CurrentUser('id') userId: string, @Body() body: { astrologerId: string }) {
    return this.chatService.requestSession(userId, body.astrologerId);
  }

  @Post('accept/:id')
  @ApiOperation({ summary: 'Astrologer accepts a chat request' })
  async acceptChat(@CurrentUser('id') userId: string, @Param('id') sessionId: string) {
    return this.chatService.acceptSession(userId, sessionId);
  }

  @Post('end/:id')
  @ApiOperation({ summary: 'End a chat session' })
  async endChat(@CurrentUser('id') userId: string, @Param('id') sessionId: string) {
    return this.chatService.endSession(userId, sessionId);
  }

  @Post('upload')
  @ApiOperation({ summary: 'Upload media in chat' })
  @UseInterceptors(FileInterceptor('file'))
  async uploadMedia(@UploadedFile() file: Express.Multer.File) {
    return this.chatService.uploadMedia(file);
  }

  @Get('sessions')
  @ApiOperation({ summary: 'Get chat sessions' })
  async getSessions(
    @CurrentUser('id') userId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.chatService.getSessions(userId, page, limit);
  }

  @Get('sessions/:id/messages')
  @ApiOperation({ summary: 'Get messages for a session' })
  async getMessages(
    @Param('id') sessionId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.chatService.getMessages(sessionId, page, limit);
  }

  @Post('ai/session')
  @ApiOperation({ summary: 'Create AI chat session' })
  async createAiSession(
    @CurrentUser('id') userId: string,
    @Body() body: { astrologerId?: string; personaPrompt?: string },
  ) {
    return this.chatService.createAiSession(userId, body.astrologerId);
  }

  @Post('ai/message')
  @ApiOperation({ summary: 'Send message to AI chatbot' })
  async sendAiMessage(@CurrentUser('id') userId: string, @Body() body: SendAiMessageDto) {
    this.logger.log(
      `[AI MESSAGE] User ${userId} | Session: ${body.sessionId || 'NEW'} | Language: ${body.language || 'en'} | Message: "${body.message}"`,
    );
    const result = await this.aiService.chatWithAI(
      userId,
      body.message,
      body.sessionId,
      body.language,
      undefined,
      body.astrologerId,
    );

    this.logger.log(`[AI MESSAGE] Response ready, streaming via WS to user ${userId}`);

    // Fire-and-forget: stream chunks over WebSocket and send push notification when done
    this.aiService
      .streamChunksToUser(result.sessionId, result.response, (event, data) =>
        this.chatGateway.emitToUser(userId, event, data),
      )
      .then(async () => {
        // After streaming completes, check if user is offline and send push notification
        const isOnline = await this.chatGateway['redis'].hget('online_users', userId);
        if (!isOnline) {
          this.logger.log(`User ${userId} is offline - sending push notification for AI response`);

          // Get first chunk of response for preview
          const responsePreview = result.response.split('|||')[0].substring(0, 100);

          await this.notificationsService.sendPush(userId, {
            title: 'AI Astrologer Response',
            body: responsePreview + '...',
            data: {
              sessionId: result.sessionId,
            },
          });
        }
      })
      .catch((err) => this.logger.error(`Stream error for ${userId}`, err));

    return { success: true, data: { sessionId: result.sessionId } };
  }

  @Get('ai/init')
  @ApiOperation({ summary: 'Initialize AI chat and get/create greeting' })
  async initializeAiChat(
    @CurrentUser('id') userId: string,
    @Query('language') language?: 'en' | 'hi',
    @Query('astrologerId') astrologerId?: string,
  ) {
    this.logger.log(
      `[AI INIT] User ${userId} | Language: ${language || 'en'} | Astrologer: ${astrologerId ?? 'default'}`,
    );

    return this.aiService.initializeChat(userId, language || 'en', astrologerId);
  }

  @Post('ai/audio')
  @ApiOperation({ summary: 'Send voice message to AI chatbot' })
  @UseInterceptors(FileInterceptor('audio', audioMulterConfig))
  async processVoice(
    @UploadedFile()
    file: Express.Multer.File,

    @CurrentUser('id')
    userId: string,

    @Body('sessionId')
    sessionId?: string,

    @Body('language')
    language?: 'en' | 'hi',
  ) {
    return this.aiService.processAudio(userId, file, sessionId, language);
  }

  @Get('ai/sessions')
  @ApiOperation({ summary: 'Get AI chat sessions' })
  async getAiSessions(@CurrentUser('id') userId: string) {
    return this.chatService.getAiSessions(userId);
  }

  @Get('ai/sessions/:id/messages')
  @ApiOperation({ summary: 'Get AI chat messages for a session' })
  async getAiMessages(@Param('id') sessionId: string) {
    return this.chatService.getAiMessages(sessionId);
  }

  @Post('ai/sessions/:id/delete')
  @ApiOperation({ summary: 'Delete AI chat session' })
  async deleteAiSession(@CurrentUser('id') userId: string, @Param('id') sessionId: string) {
    return this.chatService.deleteAiSession(userId, sessionId);
  }

  @Post('ai/admin/clear-by-phone')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Admin: Delete all AI chat sessions for a phone number' })
  async clearAiSessionsByPhone(@Body() body: { phone: string }) {
    return this.chatService.deleteAllAiSessionsByPhone(body.phone);
  }

  @Post(':id/rate')
  @ApiOperation({ summary: 'Rate a chat session' })
  async rateSession(
    @CurrentUser('id') userId: string,
    @Param('id') sessionId: string,
    @Body() body: { rating: number; review?: string },
  ) {
    return this.chatService.rateSession(userId, sessionId, body.rating, body.review);
  }
}
