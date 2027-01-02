import { OmitType } from '@nestjs/swagger';

import { CreateRequestDto } from './create-request.dto';

export class UpdateRequestDto extends OmitType(CreateRequestDto, ['id', 'bundleId']) {}
