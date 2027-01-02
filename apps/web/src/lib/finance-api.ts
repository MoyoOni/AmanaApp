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

export const financeApi = {
  // The latest 50 payments
  getRecentPayments(status?: string): Promise<Payment[]> {
    return apiClient.get(`/finance/payments${status ? `?status=${status}` : ''}`);
  },

  getEscrowTotals(): Promise<EscrowTotal[]> {
    return apiClient.get('/finance/totals');
  },
};
