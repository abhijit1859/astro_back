import { Controller, Post, Get, Param, Body, UseGuards, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { KundaliService } from './kundali.service';
import { GenerateKundaliDto } from './dto/generate-kundali.dto';
import { MatchKundaliDto } from './dto/match-kundali.dto';

@ApiTags('Kundali')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('kundali')
export class KundaliController {
  constructor(private readonly kundaliService: KundaliService) {}

  @Post('generate')
  @ApiOperation({ summary: 'Generate a new Kundali' })
  async generate(@CurrentUser('id') userId: string, @Body() dto: GenerateKundaliDto) {
    return this.kundaliService.generate(userId, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get Kundali by ID' })
  async getKundali(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.kundaliService.getKundali(userId, id);
  }

  @Get(':id/interpretation')
  @ApiOperation({ summary: 'Get AI interpretation for a Kundali' })
  async getInterpretation(@Param('id') id: string) {
    return this.kundaliService.getInterpretation(id);
  }

  @Get()
  @ApiOperation({ summary: 'List saved Kundalis' })
  async listKundalis(
    @CurrentUser('id') userId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.kundaliService.listKundalis(userId, page, limit);
  }

  @Post('match')
  @ApiOperation({ summary: 'Match two Kundalis (Gun Milan)' })
  async match(@CurrentUser('id') userId: string, @Body() dto: MatchKundaliDto) {
    return this.kundaliService.matchKundalis(userId, dto);
  }
}
