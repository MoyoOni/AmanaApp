import type { VendorCheckKind, VendorDocumentKind, VendorStatus } from '@amana/core';

import { api } from './api';
import { apiClient } from './api-client';
import { UPLOAD_TIMEOUT_MS } from './files-api';

export interface VendorDocument {
  id: string;
  label: VendorDocumentKind;
  fileName: string;
  sizeBytes: number;
  uploadedAt: string;
}

interface VendorDetails {
  id: string;
  legalName: string;
  cacNumber: string | null;
  tin: string | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  categories: string[];
  regions: string[];
  references: string | null;
  status: keyof typeof VendorStatus;
  submittedAt: string | null;
  vettingNote: string | null;
  documents: VendorDocument[];
}

export type VendorApplication = VendorDetails;

export interface VendorForVetting extends VendorDetails {
  createdAt: string;
  user: { name: string; email: string; phone: string } | null;
  checks: { kind: keyof typeof VendorCheckKind; checkedAt: string; checkedBy: { name: string } }[];
}

export interface ApplicationForm {
  legalName: string;
  cacNumber: string;
  tin: string;
  contactName: string;
  contactEmail: string;
  phone: string;
  categories: string[];
  regions: string[];
  references: string;
}

export const applicationApi = {
  get: () => apiClient.get<{ application: VendorApplication | null }>('/vendors/me/application').then(({ application }) => application),

  save: (data: ApplicationForm) => api.put('/vendors/me/application', data),

  submit: () => apiClient.post('/vendors/me/application/submit'),

  addDocument: (kind: VendorDocumentKind, file: File) => {
    const body = new FormData();
    body.append('file', file);
    return api.post(`/vendors/me/documents/${kind}`, body, { timeout: UPLOAD_TIMEOUT_MS });
  },

  removeDocument: (id: string) => apiClient.delete(`/vendors/me/documents/${id}`),

  documentLink: (id: string) => apiClient.get<{ url: string }>(`/vendors/documents/${id}/link`).then(({ url }) => url),
};

export const vettingApi = {
  get: (id: string) => apiClient.get<VendorForVetting>(`/admin/vendors/${id}`),

  saveChecks: (id: string, checks: string[]) => api.put(`/admin/vendors/${id}/checks`, { checks }),

  askForInfo: (id: string, note: string) => apiClient.post(`/admin/vendors/${id}/info-request`, { note }),
};
