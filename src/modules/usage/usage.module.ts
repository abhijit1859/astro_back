import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UsageService } from './usage.service';
import { UserUsage, UserUsageSchema } from '../../common/database/schemas/user-usage.schema';

@Module({
  imports: [MongooseModule.forFeature([{ name: UserUsage.name, schema: UserUsageSchema }])],
  providers: [UsageService],
  exports: [UsageService],
})
export class UsageModule {}
