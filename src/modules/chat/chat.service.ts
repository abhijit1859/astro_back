import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ChatSession } from '../../common/database/schemas/chat-session.schema';
import { Message } from '../../common/database/schemas/message.schema';
import { AIChatSession } from '../../common/database/schemas/ai-chat-session.schema';
import { Astrologer } from '../../common/database/schemas/astrologer.schema';
import { Wallet } from '../../common/database/schemas/wallet.schema';
import { User } from '../../common/database/schemas/user.schema';
import { WalletService } from '../wallet/wallet.service';
import { NotificationsService } from '../notifications/notifications.service';
import { UsageService } from '../usage/usage.service';
import { TransactionType } from '../../common/database/enums/transaction.enum';

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(ChatSession.name) private chatSessionModel: Model<ChatSession>,
    @InjectModel(Message.name) private messageModel: Model<Message>,
    @InjectModel(AIChatSession.name) private aiChatSessionModel: Model<AIChatSession>,
    @InjectModel(Astrologer.name) private astrologerModel: Model<Astrologer>,
    @InjectModel(Wallet.name) private walletModel: Model<Wallet>,
    @InjectModel(User.name) private userModel: Model<User>,
    private wallet: WalletService,
    private notifications: NotificationsService,
    private usage: UsageService,
  ) {}

  async requestSession(userId: string, astrologerId: string) {
    const astrologer = await this.astrologerModel.findById(astrologerId).exec();
    if (!astrologer) throw new NotFoundException('Astrologer not found');
    if (astrologer.status !== 'ONLINE')
      throw new BadRequestException('Astrologer is not available');

    // Check free tier usage
    const { hasFreeMins, hasFreeChats } = await this.usage.hasFreeUsage(userId);
    const isFreeSession = hasFreeMins && hasFreeChats;

    if (!isFreeSession) {
      const minBalance = astrologer.ratePerMinute * 5;
      const hasBalance = await this.wallet.checkMinBalance(userId, minBalance);
      if (!hasBalance) {
        throw new BadRequestException(`Minimum balance of ₹${minBalance} required`);
      }
    }

    // Increment chat count for free tier tracking
    await this.usage.incrementChatCount(userId);

    const session = await this.chatSessionModel.create({
      userId,
      astrologerId,
      status: 'WAITING',
      ratePerMinute: astrologer.ratePerMinute,
      isFreeSession,
    });

    await this.notifications.sendPush(astrologer.userId.toString(), {
      title: 'New Chat Request',
      body: 'A user wants to chat with you',
      data: { type: 'CHAT_REQUEST', sessionId: session._id.toString() },
    });

    return { success: true, data: session };
  }

  async acceptSession(astrologerUserId: string, sessionId: string) {
    const session = await this.chatSessionModel.findById(sessionId).populate('astrologerId').exec();
    if (!session) throw new NotFoundException('Session not found');
    if ((session.astrologerId as any).userId !== astrologerUserId) throw new ForbiddenException();
    if (session.status !== 'WAITING')
      throw new BadRequestException('Session is not in waiting state');

    const updated = await this.chatSessionModel
      .findByIdAndUpdate(sessionId, { status: 'ACTIVE', startedAt: new Date() }, { new: true })
      .exec();

    await this.astrologerModel.findByIdAndUpdate(session.astrologerId, { status: 'BUSY' }).exec();

    return { success: true, data: updated };
  }

  async endSession(userId: string, sessionId: string) {
    const session = await this.chatSessionModel.findById(sessionId).populate('astrologerId').exec();
    if (!session) throw new NotFoundException('Session not found');
    if (session.status !== 'ACTIVE') throw new BadRequestException('Session is not active');

    const endedAt = new Date();
    const duration = session.startedAt
      ? Math.ceil((endedAt.getTime() - session.startedAt.getTime()) / 1000)
      : 0;
    const durationMinutes = Math.ceil(duration / 60);
    const totalCost = durationMinutes * (session.ratePerMinute || session.costPerMinute);

    // Track minutes used
    await this.usage.incrementMinutesUsed(session.userId.toString(), durationMinutes);

    // Only deduct wallet if not a free session
    if (!(session as any).isFreeSession) {
      await this.wallet.deductBalance(
        session.userId.toString(),
        totalCost,
        `Chat session ${sessionId}`,
        TransactionType.CHAT_DEDUCTION,
      );
    }

    const astrologer = session.astrologerId as any;
    const astrologerEarning = totalCost * (1 - astrologer.commissionRate);
    await this.astrologerModel
      .findByIdAndUpdate(session.astrologerId, {
        status: 'ONLINE',
        $inc: {
          totalEarnings: astrologerEarning,
          pendingPayout: astrologerEarning,
          totalConsultations: 1,
        },
      })
      .exec();

    const updated = await this.chatSessionModel
      .findByIdAndUpdate(
        sessionId,
        { status: 'ENDED', endedAt, duration, totalCost },
        { new: true },
      )
      .exec();

    return { success: true, data: updated };
  }

  async uploadMedia(file: Express.Multer.File) {
    const mediaUrl = `/uploads/chat/${Date.now()}-${file.originalname}`;
    return { success: true, data: { mediaUrl } };
  }

  async getSessions(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;

    // Find astrologer ID if user is an astrologer
    const astrologer = await this.astrologerModel.findOne({ userId }).exec();
    const query = astrologer
      ? { $or: [{ userId }, { astrologerId: astrologer._id.toString() }] }
      : { userId };

    const [sessions, total] = await Promise.all([
      this.chatSessionModel
        .find(query)
        .populate({
          path: 'astrologerId',
          populate: { path: 'userId', select: 'name avatarUrl' },
        })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.chatSessionModel.countDocuments(query).exec(),
    ]);
    return {
      success: true,
      data: sessions,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getMessages(sessionId: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const [messages, total] = await Promise.all([
      this.messageModel.find({ sessionId }).sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      this.messageModel.countDocuments({ sessionId }).exec(),
    ]);
    return {
      success: true,
      data: messages.reverse(),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async createAiSession(userId: string, astrologerId?: string) {
    const effectiveAstrologerId = astrologerId ?? null;
    let session = await this.aiChatSessionModel
      .findOne({
        userId,
        astrologerId: effectiveAstrologerId,
      })
      .exec();

    if (!session) {
      session = await this.aiChatSessionModel.create({
        userId,
        astrologerId: effectiveAstrologerId,
        title: astrologerId ? 'Persona Chat' : 'AI Astrologer',
      });
    }

    return { success: true, data: session };
  }

  async getAiSessions(userId: string) {
    const sessions = await this.aiChatSessionModel.find({ userId }).sort({ updatedAt: -1 }).exec();
    return { success: true, data: sessions };
  }

  async getAiMessages(sessionId: string) {
    const session = await this.aiChatSessionModel.findById(sessionId).populate('messages').exec();
    return { success: true, data: session?.messages || [] };
  }

  async deleteAiSession(userId: string, sessionId: string) {
    const session = await this.aiChatSessionModel.findById(sessionId).exec();
    if (!session) throw new NotFoundException('Session not found');
    if (session.userId.toString() !== userId) throw new ForbiddenException('Not authorized');

    await this.aiChatSessionModel.findByIdAndDelete(sessionId).exec();
    return { success: true, message: 'Session deleted successfully' };
  }

  async rateSession(userId: string, sessionId: string, rating: number, review?: string) {
    const session = await this.chatSessionModel.findById(sessionId).exec();
    if (!session) throw new NotFoundException('Session not found');
    if (session.userId.toString() !== userId) throw new ForbiddenException();

    const updated = await this.chatSessionModel
      .findByIdAndUpdate(sessionId, { rating, review }, { new: true })
      .exec();

    const avgRatingResult = await this.chatSessionModel.aggregate([
      {
        $match: {
          astrologerId: session.astrologerId,
          rating: { $ne: null },
        },
      },
      {
        $group: {
          _id: null,
          avgRating: { $avg: '$rating' },
          count: { $sum: 1 },
        },
      },
    ]);

    const avgData = avgRatingResult[0];
    await this.astrologerModel
      .findByIdAndUpdate(session.astrologerId, {
        rating: avgData?.avgRating || 0,
        totalReviews: avgData?.count || 0,
      })
      .exec();

    return { success: true, data: updated };
  }

  async deleteAllAiSessionsByPhone(phone: string) {
    // Find user by phone
    const user = await this.userModel.findOne({ phone }).exec();
    if (!user) throw new NotFoundException('User with this phone number not found');

    // Delete all AI chat sessions for this user
    const result = await this.aiChatSessionModel.deleteMany({ userId: user._id }).exec();

    return {
      success: true,
      message: `Deleted ${result.deletedCount} AI chat sessions for phone ${phone}`,
      deletedCount: result.deletedCount,
    };
  }
}
