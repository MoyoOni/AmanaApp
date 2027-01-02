import type { ProcurementCategory, RequestCheck, VendorTier } from '@amana/core';
import type { Quote, QuoteStatus, RequestDetail } from '@/types';

import { api } from './api';
import { apiClient } from './api-client';
import type { SavedFile, SharedFile } from './files-api';

export interface SourcingQuote extends Omit<Quote, 'vendor'> {
  adminNotes: string | null;
  sharedAt: string | null;
  vendor: { legalName: string; tier: VendorTier; onTimeRate: number; totalOrders: number; status: string } | null;
}

export interface Invitation {
  id: string;
  vendorId: string;
  deadline: string;
  respondedAt: string | null;
  isLate: boolean;
  notes: string | null;
  vendor: { legalName: string; status: string };
}

export interface RequestItem {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  specification: string | null;
}

export interface RequestReview {
  items: { description: string; quantity: number; unit: string; specification?: string }[];
  checks: RequestCheck[];
}

export interface SourcingRequest extends Omit<RequestDetail, 'quotes'> {
  buyer: { name: string };
  internalNotes: string | null;
  checks: RequestCheck[];
  items: RequestItem[];
  orders: { id: string; number: number; createdAt: string }[];
  statusChanges: {
    id: string;
    fromStatus: string;
    toStatus: string;
    createdAt: string;
    actor: { name: string };
    // Set when the change was to one of its quotes
    quote: { vendor: { legalName: string } | null } | null;
  }[];
  attachments: SavedFile[];
  rfqs: Invitation[];
  quotes: SourcingQuote[];
}

export interface SuitableVendor {
  id: string;
  legalName: string;
  tier: VendorTier;
  regions: string[];
  onTimeRate: number;
  totalOrders: number;
  servesArea: boolean;
  canSignIn: boolean;
}

// What an invited vendor sees: no buyer name, budget or street address
export interface VendorInvitation {
  id: string;
  sentAt: string;
  deadline: string;
  notes: string | null;
  respondedAt: string | null;
  isOpen: boolean;
  request: {
    id: string;
    number: number;
    category: ProcurementCategory;
    subCategory: string | null;
    description: string;
    deliveryCity: string;
    deliveryLga: string;
    urgency: string;
    items: RequestItem[];
    attachments: SharedFile[];
  };
  quotes: { id: string; status: QuoteStatus }[];
}

export const sourcingApi = {
  getRequest: (id: string) => apiClient.get<SourcingRequest>(`/admin/requests/${id}`),

  saveReview: (id: string, data: RequestReview) =>
    api.put<SourcingRequest>(`/admin/requests/${id}/review`, data).then((r) => r.data),

  markReady: (id: string) => apiClient.post<SourcingRequest>(`/admin/requests/${id}/ready`),

  saveRequestNotes: (id: string, internalNotes: string) => apiClient.patch(`/admin/requests/${id}/notes`, { internalNotes }),

  getVendors: (id: string) => apiClient.get<SuitableVendor[]>(`/admin/requests/${id}/vendors`),

  invite: (id: string, data: { vendorIds: string[]; deadline: string; notes?: string }) =>
    apiClient.post<SourcingRequest>(`/admin/requests/${id}/invitations`, data),

  shareQuotes: (id: string, data: { quoteIds: string[]; recommendedId?: string }) =>
    api.put<SourcingRequest>(`/admin/requests/${id}/shared-quotes`, data).then((r) => r.data),

  saveQuoteNotes: (quoteId: string, adminNotes: string) => apiClient.patch(`/admin/quotes/${quoteId}/notes`, { adminNotes }),

  getInvitations: () => apiClient.get<VendorInvitation[]>('/quotes/invitations'),
};
