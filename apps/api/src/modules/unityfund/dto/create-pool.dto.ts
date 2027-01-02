import { IsInt, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString } from 'class-validator';

export class CreatePoolDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsInt()
  @IsPositive()
  totalAmount: number;

  @IsInt()
  @IsPositive()
  minInvestment: number;

  @IsInt()
  @IsPositive()
  maxInvestment: number;

  // A percentage, such as 15 for 15%
  @IsNumber()
  @IsPositive()
  expectedReturnRate: number;

  @IsInt()
  @IsPositive()
  durationMonths: number;
}
