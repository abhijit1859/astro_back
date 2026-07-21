import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { User, UserSchema, BirthProfile, BirthProfileSchema } from '../../common/database/schemas';
import { KundaliModule } from '../kundali/kundali.module';
import { GeocodingModule } from '../../common/services/geocoding.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: BirthProfile.name, schema: BirthProfileSchema },
    ]),
    KundaliModule,
    GeocodingModule,
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
