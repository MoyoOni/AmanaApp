'use client';

import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { ReactNode, useEffect } from 'react';
import { authApi } from '@/lib/queries';
import { useAuthStore } from '@/store/auth';

const queryClient = new QueryClient();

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

  return (
    <QueryClientProvider client={queryClient}>
      <RestoreUser />
      {children}
    </QueryClientProvider>
  );
}