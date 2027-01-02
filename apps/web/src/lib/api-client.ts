import { api } from './api';

export const apiClient = {
  get: <T>(url: string): Promise<T> => api.get<T>(url).then((r) => r.data),
  post: <T>(url: string, data?: unknown): Promise<T> => api.post<T>(url, data).then((r) => r.data),
  patch: <T>(url: string, data?: unknown): Promise<T> => api.patch<T>(url, data).then((r) => r.data),
  delete: <T>(url: string): Promise<T> => api.delete<T>(url).then((r) => r.data),
};
