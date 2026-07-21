import {
  IsString,
  IsNumber,
  IsEnum,
  IsBoolean,
  IsOptional,
  MinLength,
  MaxLength,
  Min,
  Max,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateBirthProfileDto {
  @ApiProperty({ example: 'My Profile' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: '1990-05-15' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must be YYYY-MM-DD' })
  dateOfBirth: string;

  @ApiProperty({ example: '14:30' })
  @IsString()
  @Matches(/^\d{2}:\d{2}(:\d{2})?$/, { message: 'Time must be HH:mm or HH:mm:ss' })
  timeOfBirth: string;

  @ApiProperty({ example: 'Mumbai, India' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  placeOfBirth: string;

  @ApiProperty({ example: 19.076 })
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude: number;

  @ApiProperty({ example: 72.8777 })
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude: number;

  @ApiProperty({ example: 'Asia/Kolkata' })
  @IsString()
  timezone: string;

  @ApiProperty({ enum: ['MALE', 'FEMALE', 'OTHER'] })
  @IsEnum(['MALE', 'FEMALE', 'OTHER'] as const)
  gender: 'MALE' | 'FEMALE' | 'OTHER';

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
