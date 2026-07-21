import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AstrologerController } from './astrologer.controller';
import { AstrologerService } from './astrologer.service';
import { Astrologer, AstrologerSchema } from '../../common/database/schemas/astrologer.schema';
import { User, UserSchema } from '../../common/database/schemas/user.schema';
import { ChatSession, ChatSessionSchema } from '../../common/database/schemas/chat-session.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Astrologer.name, schema: AstrologerSchema },
      { name: User.name, schema: UserSchema },
      { name: ChatSession.name, schema: ChatSessionSchema },
    ]),
  ],
  controllers: [AstrologerController],
  providers: [AstrologerService],
  exports: [AstrologerService],
})
export class AstrologerModule {}
