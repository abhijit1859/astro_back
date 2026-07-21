import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AiService } from './ai.service';
import { EmbeddingService } from './embedding.service';
import { SemanticCacheService } from './semantic-cache.service';
import { WalletModule } from '../wallet/wallet.module';
import { UsageModule } from '../usage/usage.module';
import { Kundali, KundaliSchema } from '../../common/database/schemas/kundali.schema';
import {
  BirthProfile,
  BirthProfileSchema,
} from '../../common/database/schemas/birth-profile.schema';
import {
  InterpretationCache,
  InterpretationCacheSchema,
} from '../../common/database/schemas/interpretation-cache.schema';
import {
  AstrologicalKnowledge,
  AstrologicalKnowledgeSchema,
} from '../../common/database/schemas/astrological-knowledge.schema';
import {
  AIChatSession,
  AIChatSessionSchema,
} from '../../common/database/schemas/ai-chat-session.schema';
import { Wallet, WalletSchema } from '../../common/database/schemas/wallet.schema';
import { Astrologer, AstrologerSchema } from '../../common/database/schemas/astrologer.schema';
import { CloudinaryService } from '@/common/cloudinary/cloudinary.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Kundali.name, schema: KundaliSchema },
      { name: BirthProfile.name, schema: BirthProfileSchema },
      { name: InterpretationCache.name, schema: InterpretationCacheSchema },
      { name: AstrologicalKnowledge.name, schema: AstrologicalKnowledgeSchema },
      { name: AIChatSession.name, schema: AIChatSessionSchema },
      { name: Wallet.name, schema: WalletSchema },
      { name: Astrologer.name, schema: AstrologerSchema },
    ]),
    WalletModule,
    UsageModule,
  ],
  providers: [AiService, EmbeddingService, SemanticCacheService, CloudinaryService],
  exports: [AiService, EmbeddingService, SemanticCacheService],
})
export class AiModule {}
