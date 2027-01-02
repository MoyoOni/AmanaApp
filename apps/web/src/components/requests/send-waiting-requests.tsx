'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { requestRef } from '@/lib/status';
import { sendWaitingRequests, useWaitingRequests } from '@/lib/waiting-requests';
import { useAuthStore } from '@/store/auth';

// A phone can report a connection before it really has one, so keep trying
const RETRY_MS = 30_000;

export function SendWaitingRequests() {
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { items, reload } = useWaitingRequests();
  const isWaiting = items.some(({ refusedBecause }) => !refusedBecause);

  useEffect(() => {
    reload();
    // Another tab may have added or sent one
    window.addEventListener('storage', reload);
    return () => window.removeEventListener('storage', reload);
  }, [isAuthenticated, reload]);

  useEffect(() => {
    if (!isAuthenticated || !isWaiting) return;
    const send = () =>
      void sendWaitingRequests((saved, { isDraft }) => {
        toast.success(isDraft ? 'You’re back online. Your draft is saved.' : `You’re back online. Request ${requestRef(saved)} has been sent.`);
        void queryClient.invalidateQueries();
      });
    if (navigator.onLine) send();
    window.addEventListener('online', send);
    const timer = setInterval(send, RETRY_MS);
    return () => {
      window.removeEventListener('online', send);
      clearInterval(timer);
    };
  }, [isAuthenticated, isWaiting, queryClient]);

  return null;
}
