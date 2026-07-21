import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { UserUsage } from '../../common/database/schemas/user-usage.schema';

@Injectable()
export class UsageService {
  constructor(@InjectModel(UserUsage.name) private usageModel: Model<UserUsage>) {}

  async getUsage(userId: string) {
    const usage = await this.usageModel
      .findOneAndUpdate(
        { userId },
        {
          $setOnInsert: { userId, freeMinutesUsed: 0, freeChatsUsed: 0, freeAudioSessionsUsed: 0 },
        },
        { upsert: true, new: true },
      )
      .exec();
    return usage;
  }

  async hasFreeUsage(userId: string) {
    const usage = await this.getUsage(userId);
    return {
      hasFreeMins: usage.freeMinutesUsed < usage.freeMinutesLimit,
      hasFreeChats: usage.freeChatsUsed < usage.freeChatsLimit,
      usage,
      hasFreeAudioSessions: usage.freeAudioSessionsUsed < usage.freeAudioSessionsLimit,
    };
  }

  async incrementChatCount(userId: string) {
    return this.usageModel
      .findOneAndUpdate({ userId }, { $inc: { freeChatsUsed: 1 } }, { new: true })
      .exec();
  }

  async incrementAudioSessionCount(userId: string) {
    return this.usageModel
      .findOneAndUpdate({ userId }, { $inc: { freeAudioSessionsUsed: 1 } }, { new: true })
      .exec();
  }
  async incrementMinutesUsed(userId: string, minutes: number) {
    return this.usageModel
      .findOneAndUpdate({ userId }, { $inc: { freeMinutesUsed: minutes } }, { new: true })
      .exec();
  }

  async shouldCharge(userId: string): Promise<boolean> {
    const { hasFreeMins, hasFreeChats } = await this.hasFreeUsage(userId);
    return !hasFreeMins || !hasFreeChats;
  }

  async shouldChargeForAudio(userId: string): Promise<boolean> {
    const { hasFreeAudioSessions } = await this.hasFreeUsage(userId);

    return !hasFreeAudioSessions;
  }
  async createUsage(userId: string) {
    return this.usageModel
      .findOneAndUpdate(
        { userId },
        {
          $setOnInsert: { userId, freeMinutesUsed: 0, freeChatsUsed: 0, freeAudioSessionsUsed: 0 },
        },
        { upsert: true, new: true },
      )
      .exec();
  }

  async markFirstRecharge(userId: string) {
    return this.usageModel
      .findOneAndUpdate(
        { userId, hasRechargedOnce: false },
        { hasRechargedOnce: true, firstRechargeAt: new Date() },
        { new: true },
      )
      .exec();
  }
}
