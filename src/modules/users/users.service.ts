import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, BirthProfile } from '../../common/database/schemas';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { CreateBirthProfileDto } from './dto/create-birth-profile.dto';
import { UpdateBirthProfileDto } from './dto/update-birth-profile.dto';
import { KundaliService } from '../kundali/kundali.service';
import { GeocodingService } from '../../common/services/geocoding.service';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectModel(User.name) private userModel: Model<User>,
    @InjectModel(BirthProfile.name) private birthProfileModel: Model<BirthProfile>,
    private kundali: KundaliService,
    private geocoding: GeocodingService,
  ) {}

  async getProfile(userId: string) {
    const user = await this.userModel
      .findById(userId)
      .populate('birthProfiles')
      .populate('wallet')
      .exec();
    if (!user) throw new NotFoundException('User not found');
    return { success: true, data: user };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.userModel.findByIdAndUpdate(userId, dto, { new: true }).exec();
    if (!user) throw new NotFoundException('User not found');
    return { success: true, data: user };
  }

  async uploadAvatar(userId: string, file: Express.Multer.File) {
    // In production, upload to S3/Cloudinary and get URL
    const avatarUrl = `/uploads/avatars/${file.originalname}`;
    const user = await this.userModel
      .findByIdAndUpdate(userId, { avatarUrl }, { new: true })
      .exec();
    if (!user) throw new NotFoundException('User not found');
    return { success: true, data: { avatarUrl: user.avatarUrl } };
  }

  async getBirthProfiles(userId: string) {
    console.log('userID: ', userId);
    const profiles = await this.birthProfileModel.find({ userId }).sort({ createdAt: -1 }).exec();
    return { success: true, data: profiles };
  }

  async createBirthProfile(userId: string, dto: CreateBirthProfileDto) {
    if (dto.isDefault) {
      await this.birthProfileModel.updateMany({ userId, isDefault: true }, { isDefault: false });
    }

    // Auto-geocode placeOfBirth if provided
    if (dto.placeOfBirth) {
      try {
        const coords = await this.geocoding.geocode(dto.placeOfBirth);
        if (coords) {
          dto.latitude = coords.latitude;
          dto.longitude = coords.longitude;
          dto.timezone = coords.timezone;
        }
      } catch (err) {
        this.logger.error(`Geocoding failed during profile creation: ${(err as any).message}`);
      }
    }

    const profile = await this.birthProfileModel.create({
      ...dto,
      dateOfBirth: new Date(dto.dateOfBirth),
      userId,
    });

    // Auto-generate kundali so AI chat has chart context
    this.kundali.generate(userId, { birthProfileId: profile._id.toString() }).catch((err) => {
      this.logger.error(`Auto kundali generation failed for profile ${profile._id}`, err);
    });

    return { success: true, data: profile };
  }

  async updateBirthProfile(userId: string, profileId: string, dto: UpdateBirthProfileDto) {
    const profile = await this.birthProfileModel.findById(profileId).exec();
    if (!profile) throw new NotFoundException('Birth profile not found');
    if (profile.userId.toString() !== userId) throw new ForbiddenException();

    if (dto.isDefault) {
      await this.birthProfileModel.updateMany({ userId, isDefault: true }, { isDefault: false });
    }

    // Auto-geocode if placeOfBirth has changed
    if (dto.placeOfBirth && dto.placeOfBirth !== profile.placeOfBirth) {
      try {
        const coords = await this.geocoding.geocode(dto.placeOfBirth);
        if (coords) {
          dto.latitude = coords.latitude;
          dto.longitude = coords.longitude;
          dto.timezone = coords.timezone;
        }
      } catch (err) {
        this.logger.error(`Geocoding failed during profile update: ${(err as any).message}`);
      }
    }

    const updated = await this.birthProfileModel
      .findByIdAndUpdate(
        profileId,
        {
          ...dto,
          ...(dto.dateOfBirth ? { dateOfBirth: new Date(dto.dateOfBirth) } : {}),
        },
        { new: true },
      )
      .exec();
    return { success: true, data: updated };
  }

  async deleteBirthProfile(userId: string, profileId: string) {
    const profile = await this.birthProfileModel.findById(profileId).exec();
    if (!profile) throw new NotFoundException('Birth profile not found');
    if (profile.userId.toString() !== userId) throw new ForbiddenException();

    await this.birthProfileModel.findByIdAndDelete(profileId).exec();
    return { success: true, message: 'Birth profile deleted' };
  }
}
