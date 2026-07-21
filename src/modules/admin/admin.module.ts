import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { WalletModule } from '../wallet/wallet.module';
import { User, UserSchema } from '../../common/database/schemas/user.schema';
import { Astrologer, AstrologerSchema } from '../../common/database/schemas/astrologer.schema';
import { ChatSession, ChatSessionSchema } from '../../common/database/schemas/chat-session.schema';
import { Payment, PaymentSchema } from '../../common/database/schemas/payment.schema';
import { OfferCode, OfferCodeSchema } from '../../common/database/schemas/offer-code.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Astrologer.name, schema: AstrologerSchema },
      { name: ChatSession.name, schema: ChatSessionSchema },
      { name: Payment.name, schema: PaymentSchema },
      { name: OfferCode.name, schema: OfferCodeSchema },
    ]),
    WalletModule,
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
