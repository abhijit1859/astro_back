import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Referral } from '../../common/database/schemas/referral.schema';
import { User } from '../../common/database/schemas/user.schema';
import { UserUsage } from '../../common/database/schemas/user-usage.schema';
import { WalletService } from '../wallet/wallet.service';
import { TransactionType } from '../../common/database/enums/transaction.enum';
import { REFERRAL_CONFIG } from '@astroapp/shared';

@Injectable()
export class ReferralService {
  private readonly logger = new Logger(ReferralService.name);

  constructor(
    @InjectModel(Referral.name) private referralModel: Model<Referral>,
    @InjectModel(User.name) private userModel: Model<User>,
    @InjectModel(UserUsage.name) private usageModel: Model<UserUsage>,
    private wallet: WalletService,
  ) {}

  async generateReferralCode(userId: string) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new BadRequestException('User not found');

    if (user.referralCode) {
      return { success: true, data: { referralCode: user.referralCode } };
    }

    const code = this.generateCode(REFERRAL_CONFIG.CODE_LENGTH);
    await this.userModel.findByIdAndUpdate(userId, { referralCode: code }).exec();

    return { success: true, data: { referralCode: code } };
  }

  async applyReferralCode(userId: string, code: string) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new BadRequestException('User not found');

    if (user.referredBy) {
      throw new BadRequestException('You have already applied a referral code');
    }

    const referrer = await this.userModel.findOne({ referralCode: code }).exec();
    if (!referrer) throw new BadRequestException('Invalid referral code');

    if (referrer._id.toString() === userId) {
      throw new BadRequestException('Cannot use your own referral code');
    }

    // Check if this referral already exists
    const existing = await this.referralModel
      .findOne({
        referredUserId: userId,
        rewardType: 'REFERRAL_LOGIN',
      })
      .exec();
    if (existing) throw new BadRequestException('Referral already applied');

    // Set referredBy on user
    await this.userModel.findByIdAndUpdate(userId, { referredBy: code }).exec();

    // Credit referrer wallet
    await this.wallet.addBalance(
      referrer._id.toString(),
      REFERRAL_CONFIG.LOGIN_REWARD,
      `Referral reward: new user signup`,
      TransactionType.REFERRAL_LOGIN,
    );

    // Create referral record
    await this.referralModel.create({
      referrerId: referrer._id,
      referredUserId: userId,
      referralCode: code,
      rewardType: 'REFERRAL_LOGIN',
      rewardAmount: REFERRAL_CONFIG.LOGIN_REWARD,
      status: 'COMPLETED',
      completedAt: new Date(),
    });

    this.logger.log(
      `Referral login reward: ${REFERRAL_CONFIG.LOGIN_REWARD} credited to ${referrer._id}`,
    );

    return { success: true, message: 'Referral code applied successfully' };
  }

  async checkAndRewardFirstRecharge(userId: string) {
    const user = await this.userModel.findById(userId).exec();
    if (!user?.referredBy) return;

    const usage = await this.usageModel.findOne({ userId }).exec();
    if (!usage || usage.hasRechargedOnce) return;

    // Mark first recharge
    await this.usageModel
      .findOneAndUpdate(
        { userId, hasRechargedOnce: false },
        { hasRechargedOnce: true, firstRechargeAt: new Date() },
      )
      .exec();

    // Find the referrer
    const referrer = await this.userModel.findOne({ referralCode: user.referredBy }).exec();
    if (!referrer) return;

    // Check if base reward already given
    const existing = await this.referralModel
      .findOne({
        referredUserId: userId,
        rewardType: 'REFERRAL_BASE',
      })
      .exec();
    if (existing) return;

    // Credit referrer wallet with base reward
    await this.wallet.addBalance(
      referrer._id.toString(),
      REFERRAL_CONFIG.BASE_REWARD,
      `Referral reward: referred user first recharge`,
      TransactionType.REFERRAL_BASE,
    );

    // Create referral record
    await this.referralModel.create({
      referrerId: referrer._id,
      referredUserId: userId,
      referralCode: user.referredBy,
      rewardType: 'REFERRAL_BASE',
      rewardAmount: REFERRAL_CONFIG.BASE_REWARD,
      status: 'COMPLETED',
      completedAt: new Date(),
    });

    this.logger.log(
      `Referral base reward: ${REFERRAL_CONFIG.BASE_REWARD} credited to ${referrer._id}`,
    );
  }

  async getReferralStats(userId: string) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new BadRequestException('User not found');

    const referrals = await this.referralModel
      .find({ referrerId: userId })
      .populate('referredUserId', 'name phone createdAt')
      .sort({ createdAt: -1 })
      .exec();

    const totalEarnings = referrals.reduce((sum, r) => sum + r.rewardAmount, 0);
    const totalReferred = new Set(referrals.map((r) => r.referredUserId.toString())).size;

    return {
      success: true,
      data: {
        referralCode: user.referralCode,
        totalReferred,
        totalEarnings,
        referrals,
      },
    };
  }

  private generateCode(length: number): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < length; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }
}
