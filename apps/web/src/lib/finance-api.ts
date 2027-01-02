import type { PaymentStatus } from '@amana/core';

import { apiClient } from './api-client';

export interface Payment {
  id: string;
  order: { number: number };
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
  grossAmount: number;
  amanaFee: number;
  netVendorPayout: number;
  approvedById: string | null;
  problem: string | null;
}

export const financeApi = {
  getPayoutsDue(): Promise<PayoutDue[]> {
    return apiClient.get('/finance/payouts/due');
  },

  releasePayout(orderId: string, reference: string) {
    return apiClient.post(`/finance/payouts/${orderId}`, { reference });
  },

  // The latest 50 payments
  getRecentPayments(status?: string): Promise<Payment[]> {
    return apiClient.get(`/finance/payments${status ? `?status=${status}` : ''}`);
  },

  getEscrowTotals(): Promise<EscrowTotal[]> {
    return apiClient.get('/finance/totals');
  },
};
