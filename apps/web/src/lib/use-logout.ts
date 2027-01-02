import { useRouter } from 'next/navigation';

import { authApi } from '@/lib/queries';
import { useAuthStore } from '@/store/auth';

export function useLogout() {
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);

  return async () => {
    const refreshToken = localStorage.getItem('refresh_token');
    if (refreshToken) await authApi.logout(refreshToken).catch(() => null);
    logout();
    router.push('/login');
  };
}
