import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RemediesController } from './remedies.controller';
import { RemediesService } from './remedies.service';
import { Remedy, RemedySchema } from '../../common/database/schemas/remedy.schema';
import { Kundali, KundaliSchema } from '../../common/database/schemas/kundali.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Remedy.name, schema: RemedySchema },
      { name: Kundali.name, schema: KundaliSchema },
    ]),
  ],
  controllers: [RemediesController],
  providers: [RemediesService],
})
export class RemediesModule {}
