'use client';

import Link from 'next/link';
import { Button } from '@amana/ui';
import { BankDetailsCard } from '@/components/profile/bank-details';
import { TwoFactorSettings } from '@/components/profile/two-factor-settings';
import { BusinessDocuments } from '@/components/vendors/business-documents';
import { formatDate, readableCode } from '@/lib/status';
import { useLogout } from '@/lib/use-logout';
import type { UserProfile } from '@/types';

export function ProfileSections({ profile }: { profile: UserProfile }) {
  const signOut = useLogout();

  return (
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

      {profile.role === 'VENDOR' && (
        <>
          <BankDetailsCard />
          <BusinessDocuments />
        </>
      )}

      <TwoFactorSettings profile={profile} />

      <div className="flex flex-wrap items-center gap-4">
        <Button variant="secondary" className="min-h-11" onClick={signOut}>
          Sign out
        </Button>
        {profile.role === 'BUYER' && (
          <Link href="/apply" className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4">
            Become a vendor
          </Link>
        )}
        <Link href="/help" className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4">
          Help
        </Link>
      </div>
    </div>
  );
}
