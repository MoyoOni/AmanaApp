'use client';

import { useQuery } from '@tanstack/react-query';
import { BuyerPage } from '@/components/layout/buyer-page';
import { ProfileSections } from '@/components/profile/profile-sections';
import { LoadState } from '@/components/ui/load-state';
import { authApi } from '@/lib/queries';

export default function ProfilePage() {
  const { data: profile, isLoading, refetch } = useQuery({ queryKey: ['profile'], queryFn: authApi.me, refetchOnMount: 'always' });

  return (
    <BuyerPage title={profile?.name ?? 'Profile'} intro={profile?.email}>
      {!profile ? <LoadState isLoading={isLoading} what="your profile" onRetry={refetch} /> : <ProfileSections profile={profile} />}
    </BuyerPage>
  );
}
