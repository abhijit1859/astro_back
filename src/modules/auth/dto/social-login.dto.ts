import { IsString, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SocialLoginDto {
  @ApiProperty()
  @IsString()
  idToken: string;

  @ApiProperty({ enum: ['GOOGLE', 'APPLE'] })
  @IsEnum(['GOOGLE', 'APPLE'] as const)
  provider: 'GOOGLE' | 'APPLE';
}
