import { IsBoolean } from 'class-validator';

export class ShareFileDto {
  @IsBoolean()
  shared!: boolean;
}
