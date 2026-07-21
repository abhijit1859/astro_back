import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Logger, UseGuards } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Message } from '../../../common/database/schemas/message.schema';
import { ChatSession } from '../../../common/database/schemas/chat-session.schema';
import { User } from '../../../common/database/schemas/user.schema';
import { RedisService } from '../../../common/redis/redis.service';
import { NotificationsService } from '../../notifications/notifications.service';

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/chat',
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private jwt: JwtService,
    @InjectModel(Message.name) private messageModel: Model<Message>,
    @InjectModel(ChatSession.name) private chatSessionModel: Model<ChatSession>,
    @InjectModel(User.name) private userModel: Model<User>,
    private redis: RedisService,
    private notificationsService: NotificationsService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) {
        throw new Error('No token');
      }
      const payload = this.jwt.verify(token);
      (client as any).userId = payload.sub;
      await this.redis.hset('online_users', payload.sub, client.id);
      this.logger.log(`Client connected: ${payload.sub}`);
    } catch (error) {
      this.logger.error('Socket authentication failed', error);
      client.emit('auth-error', {
        message: 'Invalid token',
      });
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: Socket) {
    const userId = (client as any).userId;
    if (userId) {
      const currentSocketId = await this.redis.hget('online_users', userId);
      if (currentSocketId === client.id) {
        await this.redis.getClient().hdel('online_users', userId);
        this.logger.log(`Client disconnected (cleaned online registry): ${userId}`);
      } else {
        this.logger.log(
          `Client disconnected (skipped cleaning, active socket ID is different): ${userId}`,
        );
      }
    }
  }

  @SubscribeMessage('join-session')
  async handleJoinSession(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { sessionId: string },
  ) {
    client.join(`session:${data.sessionId}`);
    this.logger.log(`User joined session: ${data.sessionId}`);
  }

  @SubscribeMessage('send-message')
  async handleMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { sessionId: string; content: string; type: string },
  ) {
    const userId = (client as any).userId;

    // Create message
    const message = await this.messageModel.create({
      sessionId: data.sessionId,
      senderId: userId,
      content: data.content,
      type: (data.type as any) || 'TEXT',
    });

    // Emit to all participants in the session
    this.server.to(`session:${data.sessionId}`).emit('new-message', message);

    // Send push notification to recipient if offline
    try {
      const session = await this.chatSessionModel
        .findById(data.sessionId)
        .populate('userId', 'name')
        .populate('astrologerId', 'name')
        .exec();

      if (!session) return;

      // Determine recipient (opposite of sender)
      const recipientId =
        session.userId.toString() === userId
          ? session.astrologerId.toString()
          : session.userId.toString();

      // Check if recipient is online
      const isRecipientOnline = await this.redis.hget('online_users', recipientId);

      // Only send push if recipient is offline or not in this session
      if (!isRecipientOnline) {
        // Get sender info
        const sender = await this.userModel.findById(userId).exec();
        const senderName = sender?.name || 'Someone';

        // Truncate message for notification
        const messagePreview =
          data.content.length > 100 ? data.content.substring(0, 100) + '...' : data.content;

        this.logger.log(
          `Sending push notification to ${recipientId} for message in session ${data.sessionId}`,
        );

        await this.notificationsService.sendPush(recipientId, {
          title: senderName,
          body: messagePreview,
          data: {
            type: 'CHAT_MESSAGE',
            sessionId: data.sessionId,
            messageId: message.id,
            senderId: userId,
          },
        });
      } else {
        this.logger.log(`Recipient ${recipientId} is online - skipping push notification`);
      }
    } catch (error) {
      this.logger.error('Failed to send push notification:', error);
    }
  }

  @SubscribeMessage('typing-start')
  async handleTypingStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { sessionId: string },
  ) {
    const userId = (client as any).userId;
    client
      .to(`session:${data.sessionId}`)
      .emit('user-typing', { sessionId: data.sessionId, userId, isTyping: true });
  }

  @SubscribeMessage('typing-stop')
  async handleTypingStop(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { sessionId: string },
  ) {
    const userId = (client as any).userId;
    client
      .to(`session:${data.sessionId}`)
      .emit('user-typing', { sessionId: data.sessionId, userId, isTyping: false });
  }

  @SubscribeMessage('message-read')
  async handleMessageRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { sessionId: string; messageId: string },
  ) {
    await this.messageModel.findByIdAndUpdate(data.messageId, { isRead: true }).exec();
    this.server
      .to(`session:${data.sessionId}`)
      .emit('message-status', { messageId: data.messageId, status: 'READ' });
  }

  emitToUser(userId: string, event: string, data: any) {
    console.log('[GATEWAY]', userId, event, JSON.stringify(data));
    this.redis.hget('online_users', userId).then((socketId) => {
      if (socketId) {
        this.server.to(socketId).emit(event, data);
      }
    });
  }

  emitToSession(sessionId: string, event: string, data: any) {
    this.server.to(`session:${sessionId}`).emit(event, data);
  }
}
