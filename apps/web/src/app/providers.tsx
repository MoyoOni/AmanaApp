'use client';

import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { ReactNode, useEffect } from 'react';
import { SendWaitingRequests } from '@/components/requests/send-waiting-requests';
import { authApi } from '@/lib/queries';
import { useAuthStore } from '@/store/auth';

// By default, requests made offline wait and then run by themselves. People should see a clear failure
// instead, and an approval must never be sent later without them knowing.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      networkMode: 'always',
      refetchOnReconnect: true,
      retry: (failures) => navigator.onLine && failures < 3,
    },
    mutations: { networkMode: 'always' },
  },
});

// A reload keeps the tokens but not the user, so fetch the user again
function RestoreUser() {
  const { user, isAuthenticated, updateUser } = useAuthStore();
  const isMissing = isAuthenticated && !user;
  const { data } = useQuery({ queryKey: ['profile'], queryFn: authApi.me, enabled: isMissing });

  useEffect(() => {
    if (isMissing && data) updateUser(data);
  }, [isMissing, data, updateUser]);

  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  const { hydrate } = useAuthStore();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // next-pwa only registers it on pages from the older pages folder
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') void navigator.serviceWorker?.register('/sw.js');
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <RestoreUser />
      <SendWaitingRequests />
      {children}
    </QueryClientProvider>
  );
}