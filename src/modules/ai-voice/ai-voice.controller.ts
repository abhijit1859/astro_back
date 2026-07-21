import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Req,
  Get,
  Res,
  NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AiVoiceService } from './ai-voice.service';
import { CreateVoiceSessionInput, EndVoiceSessionInput } from '@astroapp/shared';
import { audioMulterConfig } from '../../common/multer/multer.config';
import { Public } from '../../common/decorators/public.decorator';
import * as fs from 'fs';
import * as path from 'path';

@Controller('ai-voice')
@UseGuards(JwtAuthGuard)
export class AiVoiceController {
  constructor(private readonly aiVoiceService: AiVoiceService) {}

  @Post('session')
  async createSession(@CurrentUser('id') userId: string, @Body() body: CreateVoiceSessionInput) {
    return this.aiVoiceService.initiateSession(userId, body.babaPersona);
  }

  @Post('session/:id/speak')
  @UseInterceptors(FileInterceptor('audio', audioMulterConfig))
  async handleVoiceInput(
    @Param('id') sessionId: string,
    @CurrentUser('id') userId: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any,
  ) {
    const protocol = req.protocol;
    const host = req.get('host');
    return this.aiVoiceService.processVoiceInput(sessionId, userId, file, protocol, host);
  }

  @Get('audio/:filename')
  @Public()
  async getAudioFile(@Param('filename') filename: string, @Res() res: any) {
    const filePath = path.join(process.cwd(), 'temp', filename);
    if (!fs.existsSync(filePath)) {
      throw new NotFoundException('Audio file not found');
    }
    res.setHeader('Content-Type', 'audio/mpeg');
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  }

  @Post('session/:id/end')
  async endSession(
    @Param('id') sessionId: string,
    @CurrentUser('id') userId: string,
    @Body() body: EndVoiceSessionInput,
  ) {
    return this.aiVoiceService.settleSession(sessionId, userId, body);
  }
}
