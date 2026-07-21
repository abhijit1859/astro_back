import { Controller, Get, Post, Patch, Body, Param, UseGuards, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AstrologerService } from './astrologer.service';

@ApiTags('Astrologer')
@Controller('astrologers')
export class AstrologerController {
  constructor(private readonly astrologerService: AstrologerService) {}

  @Get()
  @ApiOperation({ summary: 'Browse astrologers' })
  async browse(
    @Query('specialty') specialty?: string,
    @Query('language') language?: string,
    @Query('status') status?: string,
    @Query('sortBy') sortBy?: string,
    @Query('page') page?: number,
  ) {
    return this.astrologerService.browse({ specialty, language, status, sortBy, page });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get astrologer profile' })
  async getProfile(@Param('id') id: string) {
    return this.astrologerService.getProfile(id);
  }

  @Post('register')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Register as astrologer' })
  async register(
    @CurrentUser('id') userId: string,
    @Body()
    body: {
      displayName: string;
      bio: string;
      specialties: string[];
      languages: string[];
      experience: number;
      ratePerMinute: number;
    },
  ) {
    return this.astrologerService.register(userId, body);
  }

  @Patch('status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ASTROLOGER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Toggle online/offline status' })
  async toggleStatus(@CurrentUser('id') userId: string, @Body() body: { status: string }) {
    return this.astrologerService.updateStatus(userId, body.status);
  }

  @Get('me/earnings')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ASTROLOGER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get earnings dashboard' })
  async getEarnings(@CurrentUser('id') userId: string) {
    return this.astrologerService.getEarnings(userId);
  }

  @Get('me/clients')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ASTROLOGER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get client list' })
  async getClients(@CurrentUser('id') userId: string) {
    return this.astrologerService.getClients(userId);
  }
}
