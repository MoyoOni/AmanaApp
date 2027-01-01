import { apiClient } from './api-client';

interface Payment {
  id: string;
  orderId: string;
  amount: number;
  currency: string;
  status: string;
  gateway: string;
  type: string;
  description?: string;
  gatewayMetadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

interface CreateEscrowPaymentDto {
  orderId: string;
  amount: number;
  currency?: string;
  gateway: string;
  gatewayMetadata?: Record<string, unknown>;
  description?: string;
}

interface SplitPaymentDto {
  orderId: string;
  splits: Array<{
    recipientId: string;
    amount: number;
    type: string;
  }>;
}

interface FinancialReport {
  totalProcessed: number;
  totalInEscrow: number;
  totalSettled: number;
  totalRefunded: number;
  netPosition: number;
}

export const financeApi = {
  // Create an escrow payment
  createEscrowPayment(paymentData: CreateEscrowPaymentDto): Promise<Payment> {
    return apiClient.post('/finance/escrow', paymentData);
  },

  // Create a split payment
  createSplitPayment(splitData: SplitPaymentDto): Promise<Payment[]> {
    return apiClient.post('/finance/split-payment', splitData);
  },

  // Release escrow for an order
  releaseEscrow(orderId: string, releaseTo?: 'vendor' | 'buyer'): Promise<Payment> {
    return apiClient.post(`/finance/release-escrow/${orderId}`, { releaseTo });
  },

  // Settle escrow for an order
  settleEscrow(orderId: string): Promise<Payment> {
    return apiClient.post(`/finance/settle-escrow/${orderId}`);
  },

  // Refund a payment
  refundPayment(paymentId: string, reason?: string): Promise<Payment> {
    return apiClient.post(`/finance/refund/${paymentId}`, { reason });
  },

  // Get escrow balance
  getEscrowBalance(): Promise<number> {
    return apiClient.get('/finance/balance');
  },

  // Get payments for an order
  getOrderPayments(orderId: string): Promise<Payment[]> {
    return apiClient.get(`/finance/orders/${orderId}/payments`);
  },

  // Get financial report
  getFinancialReport(params?: { fromDate?: string; toDate?: string }): Promise<FinancialReport> {
    const queryParams = new URLSearchParams();
    if (params?.fromDate) queryParams.append('fromDate', params.fromDate);
    if (params?.toDate) queryParams.append('toDate', params.toDate);
    
    return apiClient.get(`/finance/reports?${queryParams.toString()}`);
  },
};