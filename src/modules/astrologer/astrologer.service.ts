import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Astrologer } from '../../common/database/schemas/astrologer.schema';
import { User } from '../../common/database/schemas/user.schema';
import { ChatSession } from '../../common/database/schemas/chat-session.schema';

@Injectable()
export class AstrologerService {
  constructor(
    @InjectModel(Astrologer.name) private astrologerModel: Model<Astrologer>,
    @InjectModel(User.name) private userModel: Model<User>,
    @InjectModel(ChatSession.name) private chatSessionModel: Model<ChatSession>,
  ) {}

  async browse(filters: {
    specialty?: string;
    language?: string;
    status?: string;
    sortBy?: string;
    page?: number;
  }) {
    const where: any = { approvalStatus: 'APPROVED' };
    if (filters.specialty) where.specialties = filters.specialty;
    if (filters.language) where.languages = filters.language;
    if (filters.status) where.status = filters.status;

    const page = filters.page || 1;
    const limit = 20;
    const sort: any =
      filters.sortBy === 'price'
        ? { ratePerMinute: 1 }
        : filters.sortBy === 'experience'
          ? { experience: -1 }
          : { rating: -1 };

    const [astrologers, total] = await Promise.all([
      this.astrologerModel
        .find(where)
        .populate('userId', 'name avatarUrl')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.astrologerModel.countDocuments(where).exec(),
    ]);

    return {
      success: true,
      data: astrologers,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getProfile(id: string) {
    const astrologer = await this.astrologerModel
      .findById(id)
      .populate('userId', 'name avatarUrl')

      .exec();
    if (!astrologer) throw new NotFoundException('Astrologer not found');

    const recentReviews = await this.chatSessionModel
      .find({
        astrologerId: id,
        rating: { $ne: null },
      })
      .select('rating review createdAt')
      .populate('userId', 'name avatarUrl')
      .sort({ createdAt: -1 })
      .limit(10)
      .exec();

    return { success: true, data: { ...astrologer.toObject(), recentReviews } };
  }

  async register(userId: string, data: any) {
    const existing = await this.astrologerModel.findOne({ userId }).exec();
    if (existing) throw new ConflictException('Already registered as astrologer');

    const astrologer = await this.astrologerModel.create({
      userId,
      ...data,
      approvalStatus: 'PENDING',
    });

    await this.userModel.findByIdAndUpdate(userId, { role: 'ASTROLOGER' }).exec();
    return { success: true, data: astrologer };
  }

  async updateStatus(userId: string, status: string) {
    const astrologer = await this.astrologerModel.findOne({ userId }).exec();
    if (!astrologer) throw new NotFoundException();

    const updated = await this.astrologerModel
      .findOneAndUpdate({ userId }, { status: status as any }, { new: true })
      .exec();
    return { success: true, data: updated };
  }

  async getEarnings(userId: string) {
    const astrologer = await this.astrologerModel.findOne({ userId }).exec();
    if (!astrologer) throw new NotFoundException();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    const todaySessions = await this.chatSessionModel.aggregate([
      {
        $match: {
          astrologerId: astrologer._id.toString(),
          status: 'ENDED',
          endedAt: { $gte: today },
        },
      },
      {
        $group: {
          _id: null,
          totalCost: { $sum: '$totalCost' },
          count: { $sum: 1 },
        },
      },
    ]);

    const monthSessions = await this.chatSessionModel.aggregate([
      {
        $match: {
          astrologerId: astrologer._id.toString(),
          status: 'ENDED',
          endedAt: { $gte: monthStart },
        },
      },
      {
        $group: {
          _id: null,
          totalCost: { $sum: '$totalCost' },
          count: { $sum: 1 },
        },
      },
    ]);

    const todayTotal = todaySessions[0]?.totalCost || 0;
    const monthTotal = monthSessions[0]?.totalCost || 0;

    return {
      success: true,
      data: {
        totalEarnings: astrologer.totalEarnings,
        pendingPayout: astrologer.pendingPayout,
        todayEarnings: todayTotal * (1 - astrologer.commissionRate),
        thisMonthEarnings: monthTotal * (1 - astrologer.commissionRate),
        todaySessions: todaySessions[0]?.count || 0,
        monthSessions: monthSessions[0]?.count || 0,
      },
    };
  }

  async getClients(userId: string) {
    const astrologer = await this.astrologerModel.findOne({ userId }).exec();
    if (!astrologer) throw new NotFoundException();

    const sessions = await this.chatSessionModel.aggregate([
      { $match: { astrologerId: astrologer._id.toString() } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: '$userId', firstSession: { $first: '$$ROOT' } } },
      { $limit: 50 },
      { $replaceRoot: { newRoot: '$firstSession' } },
    ]);

    const userIds = sessions.map((s) => s.userId);
    const users = await this.userModel
      .find({ _id: { $in: userIds } })
      .select('id name avatarUrl')
      .exec();

    return { success: true, data: users };
  }
}
