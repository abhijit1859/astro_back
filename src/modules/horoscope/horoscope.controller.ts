import { Controller, Get, Post, Param, Query, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { HoroscopeService } from './horoscope.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Horoscope')
@Controller('horoscope')
export class HoroscopeController {
  constructor(private readonly horoscopeService: HoroscopeService) {}

  @Get('today/all')
  @ApiOperation({ summary: "Get today's horoscope for all zodiac signs" })
  async getTodayAllHoroscopes() {
    return this.horoscopeService.getTodayAllHoroscopes();
  }

  @Get('today/me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get today's horoscope for current user" })
  async getTodayMyHoroscope(@Req() req: any) {
    return this.horoscopeService.getTodayMyHoroscope(req.user.userId);
  }

  @Post('generate/today')
  @ApiOperation({ summary: "Manually generate today's horoscopes (testing/admin)" })
  async generateTodayHoroscopes() {
    return this.horoscopeService.generateDailyHoroscopes();
  }

  @Get(':sign')
  @ApiOperation({ summary: 'Get horoscope for a zodiac sign' })
  async getHoroscope(
    @Param('sign') sign: string,
    @Query('period') period: string = 'DAILY',
    @Query('date') date?: string,
  ) {
    return this.horoscopeService.getHoroscope(sign.toUpperCase(), period.toUpperCase(), date);
  }
}
