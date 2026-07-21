import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Notification } from '../../common/database/schemas/notification.schema';
import { PushToken } from '../../common/database/schemas/push-token.schema';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectModel(Notification.name) private notificationModel: Model<Notification>,
    @InjectModel(PushToken.name) private pushTokenModel: Model<PushToken>,
  ) {}

  async getNotifications(userId: string, page = 1) {
    const limit = 20;
    const skip = (page - 1) * limit;
    const [notifications, total] = await Promise.all([
      this.notificationModel
        .find({ userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.notificationModel.countDocuments({ userId }).exec(),
    ]);
    return {
      success: true,
      data: notifications,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async markAsRead(userId: string, notificationId: string) {
    await this.notificationModel
      .updateMany({ _id: notificationId, userId }, { isRead: true })
      .exec();
    return { success: true };
  }

  async markAllRead(userId: string) {
    await this.notificationModel.updateMany({ userId, isRead: false }, { isRead: true }).exec();
    return { success: true };
  }

  async registerToken(userId: string, token: string, platform: string) {
    await this.pushTokenModel
      .findOneAndUpdate({ token }, { userId, platform }, { upsert: true, new: true })
      .exec();
    return { success: true };
  }

  async getUnreadCount(userId: string) {
    const count = await this.notificationModel.countDocuments({ userId, isRead: false }).exec();
    return { success: true, data: { count } };
  }

  async sendPush(
    userId: string,
    notification: { title: string; body: string; data?: Record<string, string> },
  ) {
    // Create in-app notification
    await this.notificationModel.create({
      userId,
      type: (notification.data?.type as any) || 'SYSTEM',
      title: notification.title,
      body: notification.body,
      data: notification.data || {},
    });

    // Send push via Expo Push API
    const tokens = await this.pushTokenModel.find({ userId }).exec();
    if (tokens.length === 0) return;

    try {
      const messages = tokens.map((t) => ({
        to: t.token,
        title: notification.title,
        body: notification.body,
        data: notification.data,
        sound: 'default' as const,
      }));

      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(messages),
      });
    } catch (error) {
      this.logger.error('Failed to send push notification', error);
    }
  }

  async createInAppNotification(
    userId: string,
    type: string,
    title: string,
    body: string,
    data?: Record<string, string>,
  ) {
    return this.notificationModel.create({
      userId,
      type: type as any,
      title,
      body,
      data: data || {},
    });
  }
}
