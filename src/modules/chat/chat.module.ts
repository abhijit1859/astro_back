import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { ChatGateway } from './gateway/chat.gateway';
import { AiModule } from '../ai/ai.module';
import { WalletModule } from '../wallet/wallet.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { UsageModule } from '../usage/usage.module';
import { ChatSession, ChatSessionSchema } from '../../common/database/schemas/chat-session.schema';
import { Message, MessageSchema } from '../../common/database/schemas/message.schema';
import {
  AIChatSession,
  AIChatSessionSchema,
} from '../../common/database/schemas/ai-chat-session.schema';
import { Astrologer, AstrologerSchema } from '../../common/database/schemas/astrologer.schema';
import { Wallet, WalletSchema } from '../../common/database/schemas/wallet.schema';
import { User, UserSchema } from '../../common/database/schemas/user.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ChatSession.name, schema: ChatSessionSchema },
      { name: Message.name, schema: MessageSchema },
      { name: AIChatSession.name, schema: AIChatSessionSchema },
      { name: Astrologer.name, schema: AstrologerSchema },
      { name: Wallet.name, schema: WalletSchema },
      { name: User.name, schema: UserSchema },
    ]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get('JWT_SECRET'),
      }),
    }),
    AiModule,
    WalletModule,
    NotificationsModule,
    UsageModule,
  ],
  controllers: [ChatController],
  providers: [ChatService, ChatGateway],
  exports: [ChatService],
})
export class ChatModule {}
