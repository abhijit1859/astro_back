import { Module } from '@nestjs/common';
import { AiVoiceController } from './ai-voice.controller';
import { AiVoiceService } from './ai-voice.service';
import { WalletModule } from '../wallet/wallet.module';
import { CloudinaryService } from '../../common/cloudinary/cloudinary.service';

@Module({
  imports: [WalletModule],
  controllers: [AiVoiceController],
  providers: [AiVoiceService, CloudinaryService],
  exports: [AiVoiceService],
})
export class AiVoiceModule {}
