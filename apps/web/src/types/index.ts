import type { RequestStatus, QuoteStatus, ProcurementCategory, RequestUrgency } from '@amana/core';
import type { SavedFile } from '@/lib/files-api';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  mfaEnabled: boolean;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
}

export interface MfaSetupChallenge {
  requiresMfaSetup: true;
  mfaToken: string;
}

export interface MfaChallenge {
  requiresMfa: true;
  mfaToken: string;
}

export interface QuoteLineItem {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  notes?: string;
}

export interface Quote {
  id: string;
  requestId: string;
  totalAmount: number;
  currency: string;
  validUntil: string;
  deliveryWindowStart?: string;
  deliveryWindowEnd?: string;
  paymentTerms?: string;
  status: QuoteStatus;
  isRecommended: boolean;
  buyerNotes?: string;
  rejectionReason?: string | null;
  // What the buyer asked the vendor to change
  changeRequest?: string | null;
  vendor?: { id: string; legalName: string } | null;
  lineItems: QuoteLineItem[];
  createdAt: string;
}

export interface RequestDetail {
  id: string;
  number: number;
  buyerId: string;
  category: ProcurementCategory;
  subCategory?: string;
  description: string;
  deliveryCity: string;
  deliveryLga: string;
  deliveryAddress: string;
  urgency: RequestUrgency;
  status: RequestStatus;
  budgetMin?: number | null;
  budgetMax?: number | null;
  createdAt: string;
  updatedAt: string;
  bundle?: { id: string; name: string } | null;
  attachments?: SavedFile[];
  quotes?: Quote[];
  _count?: { quotes: number };
}

export type { RequestStatus, QuoteStatus, ProcurementCategory, RequestUrgency };
