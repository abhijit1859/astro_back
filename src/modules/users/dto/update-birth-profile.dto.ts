import { PartialType } from '@nestjs/swagger';
import { CreateBirthProfileDto } from './create-birth-profile.dto';

export class UpdateBirthProfileDto extends PartialType(CreateBirthProfileDto) {}
