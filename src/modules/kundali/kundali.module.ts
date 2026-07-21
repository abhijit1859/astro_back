import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { KundaliController } from './kundali.controller';
import { KundaliService } from './kundali.service';
import { EphemerisService } from './ephemeris.service';
import { MatchingService } from './matching.service';
import { AiModule } from '../ai/ai.module';
import { AstrologyApiModule } from '../../common/services/astrology-api.module';
import { GeocodingModule } from '../../common/services/geocoding.module';
import { Kundali, KundaliSchema } from '../../common/database/schemas/kundali.schema';
import {
  BirthProfile,
  BirthProfileSchema,
} from '../../common/database/schemas/birth-profile.schema';
import {
  KundaliMatch,
  KundaliMatchSchema,
} from '../../common/database/schemas/kundali-match.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Kundali.name, schema: KundaliSchema },
      { name: BirthProfile.name, schema: BirthProfileSchema },
      { name: KundaliMatch.name, schema: KundaliMatchSchema },
    ]),
    AiModule,
    AstrologyApiModule,
    GeocodingModule,
  ],
  controllers: [KundaliController],
  providers: [KundaliService, EphemerisService, MatchingService],
  exports: [KundaliService, EphemerisService],
})
export class KundaliModule {}
