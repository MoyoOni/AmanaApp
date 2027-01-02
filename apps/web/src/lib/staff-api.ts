import { apiClient } from './api-client';

export type StaffRole = 'ADMIN' | 'FINANCE';

export interface StaffAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: StaffRole;
  isActive: boolean;
  mfaEnabled: boolean;
  createdAt: string;
}

export const staffApi = {
  list: () => apiClient.get<StaffAccount[]>('/users/staff'),

  // The account is made even when its email could not be sent
  invite: (data: { name: string; email: string; phone: string; role: StaffRole }) =>
    apiClient.post<StaffAccount & { isEmailSent: boolean }>('/users/staff', data),

  inviteAgain: (id: string) => apiClient.post<{ isEmailSent: boolean }>(`/users/staff/${id}/invitation`),

  resetAuthenticator: (id: string, reason: string) => apiClient.post(`/users/staff/${id}/reset-authenticator`, { reason }),

  setRole: (id: string, role: StaffRole) => apiClient.patch(`/users/${id}/role`, { role }),

  setActive: (id: string, isActive: boolean) =>
    apiClient.patch(isActive ? `/users/staff/${id}/activate` : `/users/${id}/deactivate`),
};
