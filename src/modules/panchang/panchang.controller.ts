import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PanchangService } from './panchang.service';

@ApiTags('Panchang')
@Controller('panchang')
export class PanchangController {
  constructor(private readonly panchangService: PanchangService) {}

  @Get()
  @ApiOperation({ summary: 'Get Panchang for a date and location' })
  async getPanchang(
    @Query('date') date?: string,
    @Query('lat') lat?: number,
    @Query('lng') lng?: number,
  ) {
    return this.panchangService.getPanchang(date, lat, lng);
  }

  @Get('today')
  @ApiOperation({ summary: "Get today's Panchang" })
  async getTodayPanchang(@Query('latitude') lat?: number, @Query('longitude') lng?: number) {
    return this.panchangService.getPanchang(undefined, lat, lng);
  }

  @Get('festivals')
  @ApiOperation({ summary: 'Get festivals for a month' })
  async getFestivals(@Query('month') month?: number, @Query('year') year?: number) {
    return this.panchangService.getFestivals(month, year);
  }

  @Get('muhurat')
  @ApiOperation({ summary: 'Find auspicious muhurat' })
  async findMuhurat(
    @Query('activity') activity: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.panchangService.findMuhurat(activity, startDate, endDate);
  }
}
