import { IsEnum, IsOptional, IsUUID } from 'class-validator';

export enum PaymentMethod {
  ALL = 'all',
  CARD = 'card',
  MOBILE_MONEY = 'mobile_money',
  BANK_TRANSFER = 'bank_transfer',
}

// The amount, currency and email come from the order, never from the browser
export class StartPaymentDto {
  @IsUUID()
  orderId: string;

  @IsEnum(PaymentMethod)
  @IsOptional()
  paymentMethod?: PaymentMethod;
}
