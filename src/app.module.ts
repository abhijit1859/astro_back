import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { LoggerMiddleware } from './common/middleware/logger.middleware';
import { DatabaseModule } from './common/database/database.module';
import { RedisModule } from './common/redis/redis.module';
import { AstrologyApiModule } from './common/services/astrology-api.module';
import { HealthController } from './health.controller';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { KundaliModule } from './modules/kundali/kundali.module';
import { ChatModule } from './modules/chat/chat.module';
import { AiModule } from './modules/ai/ai.module';
import { HoroscopeModule } from './modules/horoscope/horoscope.module';
import { PanchangModule } from './modules/panchang/panchang.module';
import { WalletModule } from './modules/wallet/wallet.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { RemediesModule } from './modules/remedies/remedies.module';
import { ReportsModule } from './modules/reports/reports.module';
import { AstrologerModule } from './modules/astrologer/astrologer.module';
import { AdminModule } from './modules/admin/admin.module';
import { UsageModule } from './modules/usage/usage.module';
import { ReferralModule } from './modules/referral/referral.module';
import { AiVoiceModule } from './modules/ai-voice/ai-voice.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    ScheduleModule.forRoot(),
    DatabaseModule,
    RedisModule,
    AstrologyApiModule,
    AuthModule,
    UsersModule,
    KundaliModule,
    ChatModule,
    AiModule,
    HoroscopeModule,
    PanchangModule,
    WalletModule,
    PaymentsModule,
    NotificationsModule,
    RemediesModule,
    ReportsModule,
    AstrologerModule,
    AdminModule,
    UsageModule,
    ReferralModule,
    AiVoiceModule,
  ],
  controllers: [HealthController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('*');
  }
}
