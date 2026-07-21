import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyMsg91TokenDto {
  @ApiProperty({ example: 'jwt_access_token_from_msg91_widget' })
  @IsString()
  @IsNotEmpty({ message: 'Access token is required' })
  accessToken: string;
}
