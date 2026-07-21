import {
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { CreateBirthProfileDto } from './dto/create-birth-profile.dto';
import { UpdateBirthProfileDto } from './dto/update-birth-profile.dto';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get current user profile' })
  async getProfile(@CurrentUser('id') userId: string) {
    return this.usersService.getProfile(userId);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update current user profile' })
  async updateProfile(@CurrentUser('id') userId: string, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(userId, dto);
  }

  @Post('me/avatar')
  @ApiOperation({ summary: 'Upload avatar' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('avatar'))
  async uploadAvatar(@CurrentUser('id') userId: string, @UploadedFile() file: Express.Multer.File) {
    return this.usersService.uploadAvatar(userId, file);
  }

  @Get('me/profiles')
  @ApiOperation({ summary: 'Get birth profiles' })
  async getBirthProfiles(@CurrentUser('id') userId: string) {
    return this.usersService.getBirthProfiles(userId);
  }

  @Post('me/profiles')
  @ApiOperation({ summary: 'Create birth profile' })
  async createBirthProfile(@CurrentUser('id') userId: string, @Body() dto: CreateBirthProfileDto) {
    return this.usersService.createBirthProfile(userId, dto);
  }

  @Patch('me/profiles/:id')
  @ApiOperation({ summary: 'Update birth profile' })
  async updateBirthProfile(
    @CurrentUser('id') userId: string,
    @Param('id') profileId: string,
    @Body() dto: UpdateBirthProfileDto,
  ) {
    return this.usersService.updateBirthProfile(userId, profileId, dto);
  }

  @Delete('me/profiles/:id')
  @ApiOperation({ summary: 'Delete birth profile' })
  async deleteBirthProfile(@CurrentUser('id') userId: string, @Param('id') profileId: string) {
    return this.usersService.deleteBirthProfile(userId, profileId);
  }
}
