import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HoroscopeController } from './horoscope.controller';
import { HoroscopeService } from './horoscope.service';
import {
  Horoscope,
  HoroscopeSchema,
  BirthProfile,
  BirthProfileSchema,
} from '../../common/database/schemas';
import { AiModule } from '../ai/ai.module';
import { AstrologyApiModule } from '../../common/services/astrology-api.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Horoscope.name, schema: HoroscopeSchema },
      { name: BirthProfile.name, schema: BirthProfileSchema },
    ]),
    AiModule,
    AstrologyApiModule,
  ],
  controllers: [HoroscopeController],
  providers: [HoroscopeService],
})
export class HoroscopeModule {}
