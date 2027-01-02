import type { PaymentStatus, RefundStatus } from '@amana/core';

import { apiClient } from './api-client';

export interface Refund {
  id: string;
  amount: number;
  reason: string;
  status: keyof typeof RefundStatus;
  createdAt: string;
  requestedBy: { name: string };
}

// isReceived is false while it is not clear whether Paystack has the refund
interface RefundProgress {
  status: keyof typeof RefundStatus;
  isReceived: boolean;
}

export interface Payment {
  id: string;
  order: { number: number; payout: { id: string } | null };
  refunds: Refund[];
  // Agreed in a dispute and not sent yet
  refundDue: number;
  amount: number;
  currency: string;
  status: PaymentStatus;
  gateway: string;
  type: string;
  createdAt: string;
}

export interface EscrowTotal {
  status: PaymentStatus;
  currency: string;
  amount: number;
  count: number;
}

// A delivered order whose vendor has not been paid yet
export interface PayoutDue {
  orderId: string;
  number: number;
  currency: string;
  vendorName: string | null;
  bankDetails: { bankName: string | null; accountNo: string | null; accountName: string | null } | null;
  orderTotal: number;
  // The order total, or what is left of it after refunds
  grossAmount: number;
  amanaFee: number;
  netVendorPayout: number;
  approvedById: string | null;
  problem: string | null;
}

// Bank details that a vendor saved and Finance has not confirmed
export interface BankChange {
  id: string;
  vendorName: string;
  callName: string | null;
  callPhone: string | null;
  bankName: string;
  bankAccountNo: string;
  bankAccountName: string;
  previousBankName: string | null;
  previousBankAccountNo: string | null;
  createdAt: string;
}

export const financeApi = {
  getBankChanges(): Promise<BankChange[]> {
    return apiClient.get('/finance/bank-changes');
  },

  confirmBankChange(id: string) {
    return apiClient.post(`/finance/bank-changes/${id}/confirm`);
  },

  getPayoutsDue(): Promise<PayoutDue[]> {
    return apiClient.get('/finance/payouts/due');
  },

  releasePayout(orderId: string, reference: string) {
    return apiClient.post(`/finance/payouts/${orderId}`, { reference });
  },

  // The latest 50 payments
  getRecentPayments({ status, order }: { status?: string; order?: string }): Promise<Payment[]> {
    const query = new URLSearchParams({ ...(status && { status }), ...(order && { order }) });
    return apiClient.get(`/finance/payments?${query}`);
  },

  requestRefund(data: { paymentId: string; amount: number; reason: string }): Promise<RefundProgress> {
    return apiClient.post('/finance/refunds', data);
  },

  checkRefund(id: string): Promise<RefundProgress> {
    return apiClient.post(`/finance/refunds/${id}/check`);
  },

  getEscrowTotals(): Promise<EscrowTotal[]> {
    return apiClient.get('/finance/totals');
  },
};
