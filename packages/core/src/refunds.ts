import type { RefundStatus } from './enums';

interface PaymentWithRefunds {
  amount: number;
  refunds: { amount: number; status: keyof typeof RefundStatus }[];
}

const sum = (refunds: { amount: number }[]) => refunds.reduce((total, { amount }) => total + amount, 0);

// What is left of a payment once its finished refunds are taken off
export const keptAmount = ({ amount, refunds }: PaymentWithRefunds) =>
  amount - sum(refunds.filter(({ status }) => status === 'PROCESSED'));

// What can still be refunded. A refund in progress counts as gone.
export const refundableAmount = ({ amount, refunds }: PaymentWithRefunds) =>
  amount - sum(refunds.filter(({ status }) => status !== 'FAILED'));
