import type { ProcurementCategory, VendorTier } from '@amana/core';
import type { Quote, QuoteStatus, RequestDetail } from '@/types';

import { api } from './api';
import { apiClient } from './api-client';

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

export interface SourcingRequest extends Omit<RequestDetail, 'quotes'> {
  buyer: { name: string };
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
  };
  quotes: { id: string; status: QuoteStatus }[];
}

export const sourcingApi = {
  getRequest: (id: string) => apiClient.get<SourcingRequest>(`/admin/requests/${id}`),

  getVendors: (id: string) => apiClient.get<SuitableVendor[]>(`/admin/requests/${id}/vendors`),

  invite: (id: string, data: { vendorIds: string[]; deadline: string; notes?: string }) =>
    apiClient.post<SourcingRequest>(`/admin/requests/${id}/invitations`, data),

  shareQuotes: (id: string, data: { quoteIds: string[]; recommendedId?: string }) =>
    api.put<SourcingRequest>(`/admin/requests/${id}/shared-quotes`, data).then((r) => r.data),

  saveQuoteNotes: (quoteId: string, adminNotes: string) => apiClient.patch(`/admin/quotes/${quoteId}/notes`, { adminNotes }),

  getInvitations: () => apiClient.get<VendorInvitation[]>('/quotes/invitations'),
};
