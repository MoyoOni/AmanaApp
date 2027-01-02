import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import { authApi } from '@/lib/queries';
import { useAuthStore } from '@/store/auth';

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const logout = useAuthStore((state) => state.logout);

  return async () => {
    const refreshToken = localStorage.getItem('refresh_token');
    if (refreshToken) await authApi.logout(refreshToken).catch(() => null);
    logout();
    // The next person to sign in on this device must not see this person's data
    queryClient.clear();
    router.push('/login');
  };
}
