'use client';

import Link from 'next/link';
import { roleHome } from '@/lib/role-home';
import { useAuthStore } from '@/store/auth';

// On public pages: the way back for people who are signed in
export function AccountLink() {
  const user = useAuthStore((state) => state.user);

  return (
    <Link href={user ? roleHome(user.role) : '/login'} className="inline-flex min-h-11 items-center px-2 font-semibold hover:underline">
      {user ? 'Your account' : 'Sign In'}
    </Link>
  );
}
