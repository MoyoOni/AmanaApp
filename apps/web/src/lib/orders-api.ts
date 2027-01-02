import type { OrderStatus, PaymentStatus, ShipmentStatus } from '@amana/core';

import { api } from './api';
import type { ShipmentTrackingEntry } from './logistics-api';
import type { Quote, RequestDetail } from '@/types';

export interface Order {
  id: string;
  status: keyof typeof OrderStatus;
  totalAmount: number;
  createdAt: string;
  request: RequestDetail;
  quote: Quote;
  buyer: { id: string; name: string };
}

export interface OrderDetail extends Order {
  payments: { id: string; amount: number; status: keyof typeof PaymentStatus; createdAt: string }[];
  shipments: {
    id: string;
    status: keyof typeof ShipmentStatus;
    eta: string | null;
    carrierName: string | null;
    trackingRef: string | null;
    events: ShipmentTrackingEntry[];
  }[];
}

export const ordersApi = {
  list: () => api.get<{ data: Order[] }>('/orders').then((r) => r.data.data),

  get: (id: string) => api.get<OrderDetail>(`/orders/${id}`).then((r) => r.data),

  startFulfilment: (id: string) => api.patch(`/orders/${id}/status`, { status: 'IN_FULFILMENT' }),
};
