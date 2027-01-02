import { api } from './api';
import type { AuthTokens, MfaChallenge, MfaSetupChallenge, UserProfile, RequestDetail } from '@/types';
import type { ProcurementCategory, RequestUrgency } from '@amana/core';

// ─── Auth ─────────────────────────────────────────────────────────────────────

export const authApi = {
  signup: (data: { name: string; email: string; phone: string; password: string }) =>
    api.post<{ user: UserProfile } & AuthTokens>('/auth/signup', data).then((r) => r.data),

  login: (data: { email: string; password: string; mfaCode?: string }) =>
    api.post<(AuthTokens & { user: UserProfile }) | MfaChallenge | MfaSetupChallenge>('/auth/login', data).then((r) => r.data),

  completeMfa: (data: { mfaToken: string; code: string }) =>
    api.post<AuthTokens & { user: UserProfile }>('/auth/login/mfa', data).then((r) => r.data),

  startMfaSetup: (mfaToken: string) =>
    api.post<{ secret: string; qrCodeDataUrl: string }>('/auth/login/mfa/setup', { mfaToken }).then((r) => r.data),

  completeMfaSetup: (data: { mfaToken: string; code: string }) =>
    api.post<AuthTokens & { user: UserProfile }>('/auth/login/mfa/setup/verify', data).then((r) => r.data),

  refresh: (refreshToken: string) =>
    api.post<AuthTokens>('/auth/refresh', { refreshToken }).then((r) => r.data),

  logout: (refreshToken: string) =>
    api.post('/auth/logout', { refreshToken }),

  forgotPassword: (email: string) => api.post('/auth/forgot-password', { email }),

  resetPassword: (token: string, newPassword: string) => api.post('/auth/reset-password', { token, newPassword }),

  startMfa: () => api.get<{ secret: string; qrCodeDataUrl: string }>('/auth/mfa/setup').then((r) => r.data),

  confirmMfa: (code: string) => api.post('/auth/mfa/setup/verify', { code }),

  disableMfa: (code: string) => api.post('/auth/mfa/disable', { code }),

  me: () => api.get<UserProfile>('/auth/me').then((r) => r.data),
};

// ─── Requests ────────────────────────────────────────────────────────────────

export interface CreateRequestPayload {
  // Chosen by the sender, so that sending again cannot create a second request
  id?: string;
  category: ProcurementCategory;
  subCategory?: string;
  description: string;
  deliveryCity: string;
  deliveryLga: string;
  deliveryAddress: string;
  urgency?: RequestUrgency;
  budgetMin?: number;
  budgetMax?: number;
  bundleId?: string;
}

export const requestsApi = {
  create: (data: CreateRequestPayload) =>
    api.post<RequestDetail>('/requests', data).then((r) => r.data),

  // Saves the changes and, if the request is still a draft, submits it
  update: (id: string, data: Omit<CreateRequestPayload, 'id' | 'bundleId'>) =>
    api.put<RequestDetail>(`/requests/${id}`, data).then((r) => r.data),

  createDraft: (data: Partial<CreateRequestPayload>) =>
    api.post<RequestDetail>('/requests/drafts', data).then((r) => r.data),

  updateDraft: (id: string, data: Partial<Omit<CreateRequestPayload, 'id' | 'bundleId'>>) =>
    api.put<RequestDetail>(`/requests/drafts/${id}`, data).then((r) => r.data),

  list: () => api.get<RequestDetail[]>('/requests').then((r) => r.data),

  get: (id: string) => api.get<RequestDetail>(`/requests/${id}`).then((r) => r.data),

  cancel: (id: string) => api.post<RequestDetail>(`/requests/${id}/cancel`).then((r) => r.data),

  rejectQuote: ({ id, quoteId, reason }: { id: string; quoteId: string; reason: string }) =>
    api.post<RequestDetail>(`/requests/${id}/quotes/${quoteId}/reject`, { reason }).then((r) => r.data),

  askForChanges: ({ id, quoteId, changes }: { id: string; quoteId: string; changes: string }) =>
    api.post<RequestDetail>(`/requests/${id}/quotes/${quoteId}/changes`, { changes }).then((r) => r.data),

  approveQuote: (quoteId: string) => api.post<{ id: string }>(`/orders/from-quote/${quoteId}`).then((r) => r.data),
};