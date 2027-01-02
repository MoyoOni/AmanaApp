import { UNPAID_ORDER_STATUSES, type OrderStatus, type PaymentStatus, type RefundStatus, type ShipmentStatus } from '@amana/core';

import { api } from './api';
import type { SavedFile } from './files-api';
import type { ShipmentTrackingEntry } from './logistics-api';
import type { Quote, RequestDetail } from '@/types';

export interface Order {
  id: string;
  number: number;
  status: keyof typeof OrderStatus;
  totalAmount: number;
  createdAt: string;
  request: RequestDetail;
  quote: Quote;
  buyer: { id: string; name: string };
}

export interface OrderDetail extends Order {
  payments: {
    id: string;
    amount: number;
    status: keyof typeof PaymentStatus;
    createdAt: string;
    refunds: { id: string; amount: number; status: keyof typeof RefundStatus; createdAt: string }[];
  }[];
  shipments: {
    id: string;
    status: keyof typeof ShipmentStatus;
    eta: string | null;
    carrierName: string | null;
    trackingRef: string | null;
    events: ShipmentTrackingEntry[];
  }[];
  // Left out for vendors
  attachments?: SavedFile[];
  // Left out for buyers
  payout?: { amount: number; reference: string; createdAt: string } | null;
}

export interface OrderMessage {
  id: string;
  body: string;
  createdAt: string;
  isFromBuyer: boolean;
}

export const ordersApi = {
  list: () => api.get<{ data: Order[] }>('/orders').then((r) => r.data.data),

  get: (id: string) => api.get<OrderDetail>(`/orders/${id}`).then((r) => r.data),

  messages: (id: string) => api.get<OrderMessage[]>(`/orders/${id}/messages`).then((r) => r.data),

  sendMessage: (id: string, body: string) => api.post(`/orders/${id}/messages`, { body }),

  // The server sets the amount. The buyer pays on Paystack's page and comes back to this app.
  startPayment: (orderId: string) =>
    api.post<{ authorizationUrl: string }>('/integration/initiate-payment', { orderId }).then((r) => r.data),

  approveDelivery: (id: string, fileIds: string[]) => api.post(`/admin/orders/${id}/delivery-approval`, { fileIds }),

  cancel: (id: string) => api.post(`/orders/${id}/cancel`),

  startFulfilment: (id: string) => api.patch(`/orders/${id}/status`, { status: 'IN_FULFILMENT' }),
};

export const isAwaitingPayment = ({ status }: Pick<Order, 'status'>) => UNPAID_ORDER_STATUSES.some((unpaid) => unpaid === status);
