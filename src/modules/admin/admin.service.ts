import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User } from '../../common/database/schemas/user.schema';
import { Astrologer } from '../../common/database/schemas/astrologer.schema';
import { ChatSession } from '../../common/database/schemas/chat-session.schema';
import { Payment } from '../../common/database/schemas/payment.schema';
import { OfferCode } from '../../common/database/schemas/offer-code.schema';
import { WalletService } from '../wallet/wallet.service';

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(User.name) private userModel: Model<User>,
    @InjectModel(Astrologer.name) private astrologerModel: Model<Astrologer>,
    @InjectModel(ChatSession.name) private chatSessionModel: Model<ChatSession>,
    @InjectModel(Payment.name) private paymentModel: Model<Payment>,
    @InjectModel(OfferCode.name) private offerCodeModel: Model<OfferCode>,
    private wallet: WalletService,
  ) {}

  async getDashboardStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [totalUsers, totalAstrologers, activeSessions, todayRevenueResult, totalRevenueResult] =
      await Promise.all([
        this.userModel.countDocuments().exec(),
        this.astrologerModel.countDocuments({ approvalStatus: 'APPROVED' }).exec(),
        this.chatSessionModel.countDocuments({ status: 'ACTIVE' }).exec(),
        this.paymentModel.aggregate([
          {
            $match: {
              status: 'SUCCEEDED',
              createdAt: { $gte: today },
            },
          },
          {
            $group: {
              _id: null,
              total: { $sum: '$amount' },
            },
          },
        ]),
        this.paymentModel.aggregate([
          {
            $match: {
              status: 'SUCCEEDED',
            },
          },
          {
            $group: {
              _id: null,
              total: { $sum: '$amount' },
            },
          },
        ]),
      ]);

    return {
      success: true,
      data: {
        totalUsers,
        totalAstrologers,
        activeSessions,
        todayRevenue: todayRevenueResult[0]?.total || 0,
        totalRevenue: totalRevenueResult[0]?.total || 0,
      },
    };
  }

  async getUsers(page = 1, search?: string, role?: string) {
    const limit = 20;
    const where: any = {};

    if (search) {
      where.$or = [
        { name: new RegExp(search, 'i') },
        { phone: new RegExp(search, 'i') },
        { email: new RegExp(search, 'i') },
      ];
    }
    if (role) where.role = role;

    const [users, total] = await Promise.all([
      this.userModel
        .find(where)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.userModel.countDocuments(where).exec(),
    ]);

    return {
      success: true,
      data: users,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async toggleUserBan(userId: string, isActive: boolean) {
    const user = await this.userModel.findByIdAndUpdate(userId, { isActive }, { new: true }).exec();
    return { success: true, data: user };
  }

  async getPendingAstrologers() {
    const pending = await this.astrologerModel
      .find({ approvalStatus: 'PENDING' })
      .populate('userId')
      .exec();
    return { success: true, data: pending };
  }

  async approveAstrologer(id: string, status: string) {
    const astrologer = await this.astrologerModel
      .findByIdAndUpdate(id, { approvalStatus: status as any }, { new: true })
      .exec();
    return { success: true, data: astrologer };
  }

  async getRevenueAnalytics(period = 'month') {
    const now = new Date();
    let startDate: Date;
    if (period === 'week') {
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (period === 'year') {
      startDate = new Date(now.getFullYear(), 0, 1);
    } else {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    const payments = await this.paymentModel
      .find({
        status: 'SUCCEEDED',
        createdAt: { $gte: startDate },
      })
      .sort({ createdAt: 1 })
      .exec();

    const totalRevenue = payments.reduce((sum, p) => sum + p.amount, 0);

    return { success: true, data: { period, totalRevenue, transactionCount: payments.length } };
  }

  async createOffer(data: any) {
    const offer = await this.offerCodeModel.create(data);
    return { success: true, data: offer };
  }
}
