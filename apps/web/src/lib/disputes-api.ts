import type { DisputeOutcome, DisputeSeverity, DisputeStatus, DisputeType } from '@amana/core';

import type { Paged } from './admin-api';
import { toQueryString, type ListQuery } from './admin-api';
import { apiClient } from './api-client';
import type { SavedFile, SharedFile } from './files-api';

interface DisputeBase {
  id: string;
  type: keyof typeof DisputeType;
  status: keyof typeof DisputeStatus;
  description: string;
  outcome: keyof typeof DisputeOutcome | null;
  refundAmount: number | null;
  resolution: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

// What the buyer or the vendor of the order sees
export interface OrderDispute extends DisputeBase {
  isYours: boolean;
  raisedByRole: 'BUYER' | 'VENDOR' | 'ADMIN';
  files: (SharedFile & { isYours: boolean })[];
  replies: { id: string; body: string; createdAt: string; isFromAmana: boolean }[];
}

export type DisputeSide = 'BUYER' | 'VENDOR';

export interface StaffDispute extends DisputeBase {
  severity: keyof typeof DisputeSeverity;
  raisedById: string;
  raisedBy: { name: string; role: string };
  order: {
    id: string;
    number: number;
    status: string;
    totalAmount: number;
    requestId: string;
    buyer: { name: string };
    quote: { vendor: { legalName: string } | null };
  };
}

export interface StaffDisputeDetail extends StaffDispute {
  attachments: SavedFile[];
  replies: { id: string; side: DisputeSide; body: string; createdAt: string; author: { name: string; role: string } }[];
}

export interface Settlement {
  outcome: keyof typeof DisputeOutcome;
  refundAmount?: number;
  resolution: string;
}

export const OUTCOMES: Record<keyof typeof DisputeOutcome, string> = {
  REPLACED: 'Put right by the vendor, no refund',
  PARTIAL_REFUND: 'Part of the money goes back to the buyer',
  FULL_REFUND: 'All of the money goes back to the buyer',
  NO_FAULT: 'No fault found',
};

export const PROBLEMS: Record<keyof typeof DisputeType, string> = {
  NON_DELIVERY: 'Nothing was delivered',
  PARTIAL_DELIVERY: 'Something is missing',
  WRONG_ITEMS: 'The wrong items came',
  DAMAGED_GOODS: 'Something is damaged',
  QUALITY_ISSUE: 'The quality is not what was agreed',
  OTHER: 'Something else',
};

export const disputesApi = {
  create: (data: { orderId: string; type: string; description: string }) => apiClient.post<{ id: string }>('/disputes', data),

  forOrder: (orderId: string) => apiClient.get<OrderDispute[]>(`/disputes/orders/${orderId}`),

  reply: (id: string, body: string, side?: DisputeSide) => apiClient.post(`/disputes/${id}/replies`, { body, side }),

  getAll: (query: ListQuery) => apiClient.get<Paged<StaffDispute>>(`/disputes?${toQueryString(query)}`),

  get: (id: string) => apiClient.get<StaffDisputeDetail>(`/disputes/${id}`),

  setSeverity: (id: string, severity: string) => apiClient.patch(`/disputes/${id}/severity`, { severity }),

  investigate: (id: string) => apiClient.post(`/disputes/${id}/investigate`),

  settle: (id: string, data: Settlement) => apiClient.post(`/disputes/${id}/settle`, data),

  getDisputeStats: () =>
    apiClient.get<{ open: number; underInvestigation: number; resolved: number; closed: number; total: number }>('/disputes/stats'),
};
