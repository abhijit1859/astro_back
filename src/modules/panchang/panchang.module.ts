import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PanchangController } from './panchang.controller';
import { PanchangService } from './panchang.service';
import {
  PanchangEntry,
  PanchangEntrySchema,
} from '../../common/database/schemas/panchang-entry.schema';
import { AstrologyApiModule } from '../../common/services/astrology-api.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: PanchangEntry.name, schema: PanchangEntrySchema }]),
    AstrologyApiModule,
  ],
  controllers: [PanchangController],
  providers: [PanchangService],
  exports: [PanchangService],
})
export class PanchangModule {}
