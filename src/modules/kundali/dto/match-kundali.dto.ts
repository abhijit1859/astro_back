import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class MatchKundaliDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  profileAId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  profileBId?: string;
}
