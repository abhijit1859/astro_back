import { Controller, Get, Post, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ReferralService } from './referral.service';

@ApiTags('Referral')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('referral')
export class ReferralController {
  constructor(private readonly referralService: ReferralService) {}

  @Post('apply')
  @ApiOperation({ summary: 'Apply referral code' })
  async applyCode(@CurrentUser('id') userId: string, @Body() body: { code: string }) {
    return this.referralService.applyReferralCode(userId, body.code);
  }

  @Get('my-code')
  @ApiOperation({ summary: 'Get or generate referral code' })
  async getMyCode(@CurrentUser('id') userId: string) {
    return this.referralService.generateReferralCode(userId);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get referral stats and history' })
  async getStats(@CurrentUser('id') userId: string) {
    return this.referralService.getReferralStats(userId);
  }
}
