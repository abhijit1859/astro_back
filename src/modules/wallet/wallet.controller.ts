import { Controller, Get, UseGuards, Query, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { WalletService } from './wallet.service';
import { UsageService } from '../usage/usage.service';

@ApiTags('Wallet')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('wallet')
export class WalletController {
  constructor(
    private readonly walletService: WalletService,
    private readonly usageService: UsageService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get wallet balance' })
  async getWallet(@CurrentUser('id') userId: string) {
    return this.walletService.getWallet(userId);
  }

  @Get('transactions')
  @ApiOperation({ summary: 'Get transaction history' })
  async getTransactions(
    @CurrentUser('id') userId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('type') type?: string,
  ) {
    return this.walletService.getTransactions(userId, page, limit, type);
  }

  @Get('usage')
  @ApiOperation({ summary: 'Get free tier usage' })
  async getUsage(@CurrentUser('id') userId: string) {
    const usage = await this.usageService.getUsage(userId);
    return { success: true, data: usage };
  }
}
