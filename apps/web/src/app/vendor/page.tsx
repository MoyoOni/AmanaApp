'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function VendorRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.push('/vendor/dashboard');
  }, [router]);

  return null;
}