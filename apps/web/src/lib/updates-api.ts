import { useQuery } from '@tanstack/react-query';

import { api } from './api';

export interface Update {
  id: string;
  title: string;
  body: string;
  href: string;
  isRead: boolean;
  createdAt: string;
}

const CHECK_EVERY_MS = 60_000;

export const updatesApi = {
  list: () => api.get<Update[]>('/notifications').then((r) => r.data),

  countUnread: () => api.get<{ count: number }>('/notifications/unread-count').then((r) => r.data.count),

  markAllRead: () => api.post('/notifications/read'),
};

export function useUnreadCount() {
  const { data = 0 } = useQuery({
    queryKey: ['updates', 'unread'],
    queryFn: updatesApi.countUnread,
    refetchInterval: CHECK_EVERY_MS,
  });
  return data;
}
