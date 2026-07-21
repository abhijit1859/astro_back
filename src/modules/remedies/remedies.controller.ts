import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RemediesService } from './remedies.service';

@ApiTags('Remedies')
@Controller('remedies')
export class RemediesController {
  constructor(private readonly remediesService: RemediesService) {}

  @Get('generic/:sign')
  @ApiOperation({ summary: 'Get generic remedies for a zodiac sign' })
  async getGenericRemedies(@Param('sign') sign: string) {
    return this.remediesService.getGenericRemedies(sign.toUpperCase());
  }

  @Get(':kundaliId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get personalized remedies for a kundali' })
  async getPersonalizedRemedies(@Param('kundaliId') kundaliId: string) {
    return this.remediesService.getPersonalizedRemedies(kundaliId);
  }
}
