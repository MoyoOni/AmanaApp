import { api } from './api';
import type { RequestDetail, UserProfile } from '@/types';

// ─── Quotes API ────────────────────────────────────────────────────────────────

export interface CreateQuotePayload {
  requestId: string;
  totalAmount: number;
  validUntil: string; // ISO date string
  deliveryWindowStart?: string; // ISO date string
  deliveryWindowEnd?: string; // ISO date string
  paymentTerms?: string;
  lineItems: {
    description: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    notes?: string;
  }[];
  buyerNotes?: string;
}

export interface UpdateQuotePayload {
  totalAmount?: number;
  validUntil?: string; // ISO date string
  deliveryWindowStart?: string; // ISO date string
  deliveryWindowEnd?: string; // ISO date string
  paymentTerms?: string;
  lineItems?: {
    id?: string;
    description: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    notes?: string;
  }[];
  buyerNotes?: string;
}

export interface QuoteDetail {
  id: string;
  requestId: string;
  vendorId?: string;
  totalAmount: number;
  currency: string;
  validUntil: string;
  deliveryWindowStart?: string;
  deliveryWindowEnd?: string;
  paymentTerms?: string;
  status: string;
  isRecommended: boolean;
  adminNotes?: string;
  buyerNotes?: string;
  createdAt: string;
  updatedAt: string;
  request: RequestDetail;
  lineItems: QuoteLineItem[];
}

export interface QuoteLineItem {
  id: string;
  quoteId: string;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  notes?: string;
}

export const quotesApi = {
  create: (data: CreateQuotePayload) =>
    api.post<QuoteDetail>('/quotes', data).then((r) => r.data),

  list: (status?: string) => {
    const params = status ? `?status=${status}` : '';
    return api.get<QuoteDetail[]>(`/quotes${params}`).then((r) => r.data);
  },

  get: (id: string) => api.get<QuoteDetail>(`/quotes/${id}`).then((r) => r.data),

  update: (id: string, data: UpdateQuotePayload) =>
    api.put<QuoteDetail>(`/quotes/${id}`, data).then((r) => r.data),

  send: (id: string) =>
    api.post<QuoteDetail>(`/quotes/${id}/send`).then((r) => r.data),

  cancel: (id: string) =>
    api.post<QuoteDetail>(`/quotes/${id}/cancel`).then((r) => r.data),
};