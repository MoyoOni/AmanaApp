import { api } from './api';

export interface BankDetails {
  bankName: string | null;
  bankAccountNo: string | null;
  bankAccountName: string | null;
  changedAt: string | null;
  isConfirmed: boolean;
}

export const bankApi = {
  get: () => api.get<BankDetails>('/vendors/me/bank-details').then((r) => r.data),

  save: (data: { bankName: string; bankAccountNo: string; bankAccountName: string; password: string }) =>
    api.put<BankDetails>('/vendors/me/bank-details', data).then((r) => r.data),
};
