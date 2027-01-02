import { ArrayNotEmpty, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export class ApproveDeliveryDto {
  @IsArray()
  @ArrayNotEmpty({ message: 'Choose at least one delivery photo or signed note' })
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  fileIds!: string[];
}
