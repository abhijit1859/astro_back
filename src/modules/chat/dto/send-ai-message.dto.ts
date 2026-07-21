import { IsString, IsOptional, MaxLength, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SendAiMessageDto {
  @ApiProperty({ example: 'What is my horoscope?' })
  @IsString()
  @MaxLength(1000, { message: 'Message must not exceed 1000 characters' })
  message: string;

  @ApiProperty({ example: 'session_id_here', required: false })
  @IsOptional()
  @IsString()
  sessionId?: string;

  @ApiProperty({ example: 'en', enum: ['en', 'hi'], required: false })
  @IsOptional()
  @IsEnum(['en', 'hi'])
  language?: 'en' | 'hi';

  @ApiProperty({ example: 'vyaasa', required: false })
  @IsOptional()
  @IsString()
  astrologerId?: string;

  @ApiProperty({ example: 'custom prompt description', required: false })
  @IsOptional()
  @IsString()
  personaPrompt?: string;
}
