'use client';

import { useQuery } from '@tanstack/react-query';
import { Header } from '@/components/layout/header';
import { ProfileSections } from '@/components/profile/profile-sections';
import { LoadState } from '@/components/ui/load-state';
import { authApi } from '@/lib/queries';

export default function VendorProfilePage() {
  const { data: profile, isLoading, refetch } = useQuery({ queryKey: ['profile'], queryFn: authApi.me, refetchOnMount: 'always' });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Header title="Profile" subtitle="Your details, and the account we pay you into." />
      {!profile ? <LoadState isLoading={isLoading} what="your profile" onRetry={refetch} /> : <ProfileSections profile={profile} />}
    </div>
  );
}
