import { api } from './api';
import type { Quote, RequestDetail } from '@/types';

// ─── Quotes API ────────────────────────────────────────────────────────────────

// The server works out the total from the items
interface QuoteTerms {
  validUntil: string; // ISO date string
  deliveryWindowStart: string | null; // ISO date string
  deliveryWindowEnd: string | null; // ISO date string
  paymentTerms: string;
  lineItems: {
    description: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    notes?: string;
  }[];
  buyerNotes: string;
}

export interface CreateQuotePayload extends QuoteTerms {
  requestId: string;
  isDraft: boolean;
}

export interface QuoteDetail extends Quote {
  request: RequestDetail;
}

export const quotesApi = {
  create: (data: CreateQuotePayload) =>
    api.post<QuoteDetail>('/quotes', data).then((r) => r.data),

  list: (status?: string) => {
    const params = status ? `?status=${status}` : '';
    return api.get<QuoteDetail[]>(`/quotes${params}`).then((r) => r.data);
  },

  get: (id: string) => api.get<QuoteDetail>(`/quotes/${id}`).then((r) => r.data),

  update: (id: string, data: QuoteTerms) =>
    api.put<QuoteDetail>(`/quotes/${id}`, data).then((r) => r.data),

  send: (id: string) =>
    api.post<QuoteDetail>(`/quotes/${id}/send`).then((r) => r.data),

  cancel: (id: string) =>
    api.post<QuoteDetail>(`/quotes/${id}/cancel`).then((r) => r.data),
};