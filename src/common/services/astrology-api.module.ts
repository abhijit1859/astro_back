import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AstrologyApiService } from './astrology-api.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [AstrologyApiService],
  exports: [AstrologyApiService],
})
export class AstrologyApiModule {}
