import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  UseGuards,
  Res,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ReportsService } from './reports.service';
import { Response } from 'express';
import * as fs from 'fs';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post()
  @ApiOperation({ summary: 'Request a PDF report' })
  async requestReport(
    @CurrentUser('id') userId: string,
    @Body() body: { type: string; referenceId: string },
  ) {
    return this.reportsService.requestReport(userId, body.type, body.referenceId);
  }

  @Get()
  @ApiOperation({ summary: 'Get user reports' })
  async getReports(@CurrentUser('id') userId: string) {
    return this.reportsService.getReports(userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get report details' })
  async getReport(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.reportsService.getReport(userId, id);
  }

  @Get(':id/pdf')
  @ApiOperation({ summary: 'Download PDF report' })
  async downloadPdf(@Param('id') id: string, @Res() res: Response) {
    const filePath = this.reportsService.getReportPdfPath(id);
    if (!fs.existsSync(filePath)) {
      throw new NotFoundException('PDF report file not found');
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=Report-${id}.pdf`);
    fs.createReadStream(filePath).pipe(res);
  }
}
