'use client';

import { useQuery } from '@tanstack/react-query';
import { Button } from '@amana/ui';
import { BuyerPage } from '@/components/layout/buyer-page';
import { TwoFactorSettings } from '@/components/profile/two-factor-settings';
import { LoadState } from '@/components/ui/load-state';
import { authApi } from '@/lib/queries';
import { formatDate, readableCode } from '@/lib/status';
import { useLogout } from '@/lib/use-logout';

export default function ProfilePage() {
  const signOut = useLogout();
  const { data: profile, isLoading, refetch } = useQuery({ queryKey: ['profile'], queryFn: authApi.me, refetchOnMount: 'always' });

  return (
    <BuyerPage title={profile?.name ?? 'Profile'} intro={profile?.email}>
      {!profile ? (
        <LoadState isLoading={isLoading} what="your profile" onRetry={refetch} />
      ) : (
        <div className="max-w-3xl space-y-6">
          <section aria-labelledby="details" className="rounded-lg bg-white">
            <h2 id="details" className="p-4 text-2xl font-bold sm:px-6">
              Your details
            </h2>
            <dl className="divide-y-2 divide-surface border-t-2 border-surface">
              {[
                ['Name', profile.name],
                ['Email', profile.email],
                ['Phone', profile.phone],
                ['Account type', readableCode(profile.role)],
                ['Member since', formatDate(profile.createdAt)],
              ].map(([label, value]) => (
                <div key={label} className="grid grid-cols-[7rem_1fr] gap-3 px-4 py-3 sm:px-6">
                  <dt className="text-gray-600">{label}</dt>
                  <dd className="min-w-0 break-words font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <TwoFactorSettings profile={profile} />

          <Button variant="secondary" className="min-h-11" onClick={signOut}>
            Sign out
          </Button>
        </div>
      )}
    </BuyerPage>
  );
}
