import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

// Import all schemas
import {
  User,
  UserSchema,
  BirthProfile,
  BirthProfileSchema,
  Astrologer,
  AstrologerSchema,
  PushToken,
  PushTokenSchema,
  Kundali,
  KundaliSchema,
  KundaliMatch,
  KundaliMatchSchema,
  InterpretationCache,
  InterpretationCacheSchema,
  AstrologicalKnowledge,
  AstrologicalKnowledgeSchema,
  ChatSession,
  ChatSessionSchema,
  Message,
  MessageSchema,
  AIChatSession,
  AIChatSessionSchema,
  Wallet,
  WalletSchema,
  Payment,
  PaymentSchema,
  Horoscope,
  HoroscopeSchema,
  Notification,
  NotificationSchema,
  Remedy,
  RemedySchema,
  Report,
  ReportSchema,
  PanchangEntry,
  PanchangEntrySchema,
  OfferCode,
  OfferCodeSchema,
  AuditLog,
  AuditLogSchema,
  UserUsage,
  UserUsageSchema,
  Referral,
  ReferralSchema,
} from './schemas';
import { AIVoiceSession, AIVoiceSessionSchema } from './schemas/ai-voice-session.schema';

@Global()
@Module({
  imports: [
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => {
        const uri = configService.get<string>('MONGODB_URI');

        return {
          uri,
          connectionFactory: (connection) => {
            // Add mongoose-paginate plugin to all schemas
            connection.plugin(mongoosePaginate);

            connection.on('connected', () => {
              console.log('MongoDB connected successfully');
            });

            connection.on('error', (error: any) => {
              console.error('MongoDB connection error:', error);
            });

            connection.on('disconnected', () => {
              console.log('MongoDB disconnected');
            });

            return connection;
          },
        };
      },
      inject: [ConfigService],
    }),
    // Register all schemas
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: BirthProfile.name, schema: BirthProfileSchema },
      { name: Astrologer.name, schema: AstrologerSchema },
      { name: PushToken.name, schema: PushTokenSchema },
      { name: Kundali.name, schema: KundaliSchema },
      { name: KundaliMatch.name, schema: KundaliMatchSchema },
      { name: InterpretationCache.name, schema: InterpretationCacheSchema },
      { name: AstrologicalKnowledge.name, schema: AstrologicalKnowledgeSchema },
      { name: ChatSession.name, schema: ChatSessionSchema },
      { name: Message.name, schema: MessageSchema },
      { name: AIChatSession.name, schema: AIChatSessionSchema },
      { name: Wallet.name, schema: WalletSchema },
      { name: Payment.name, schema: PaymentSchema },
      { name: Horoscope.name, schema: HoroscopeSchema },
      { name: Notification.name, schema: NotificationSchema },
      { name: Remedy.name, schema: RemedySchema },
      { name: Report.name, schema: ReportSchema },
      { name: PanchangEntry.name, schema: PanchangEntrySchema },
      { name: OfferCode.name, schema: OfferCodeSchema },
      { name: AuditLog.name, schema: AuditLogSchema },
      { name: UserUsage.name, schema: UserUsageSchema },
      { name: Referral.name, schema: ReferralSchema },
      { name: AIVoiceSession.name, schema: AIVoiceSessionSchema },
    ]),
  ],
  exports: [MongooseModule],
})
export class DatabaseModule {}
