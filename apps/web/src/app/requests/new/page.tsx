'use client';

import { Suspense, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { RequestForm } from '@/components/requests/request-form';
import { LoadState } from '@/components/ui/load-state';
import { Card } from '@/components/ui/card';
import { bundlesApi } from '@/lib/bundles-api';
import { findWaiting } from '@/lib/waiting-requests';

export default function CreateRequestPage() {
  // next build requires a Suspense boundary around useSearchParams
  return (
    <Suspense>
      <CreateRequest />
    </Suspense>
  );
}

function CreateRequest() {
  const searchParams = useSearchParams();
  const waitingId = searchParams.get('waiting');
  // Read once: it may be sent in the background while it is being edited
  const [waiting] = useState(() => (waitingId ? findWaiting(waitingId) : undefined));
  const bundleId = searchParams.get('bundleId');
  const wantedAddOns = searchParams.get('addOns')?.split(',') ?? [];
  const { data: bundle, isLoading, isError, refetch } = useQuery({
    queryKey: ['bundle', bundleId],
    queryFn: async () => {
      const found = await bundlesApi.getBundle(bundleId ?? '');
      if (!found.isActive) throw new Error('This bundle is no longer offered');
      return found;
    },
    retry: 1,
    enabled: Boolean(bundleId),
    staleTime: Infinity,
  });

  if (waitingId) {
    return (
      <div className="p-4 sm:p-6 max-w-3xl mx-auto">
        <Header title="Edit Request" action={{ label: 'Back to My Requests', href: '/dashboard/requests' }} />
        {waiting ? (
          <RequestForm waiting={waiting} />
        ) : (
          <Card className="p-6 mt-6 text-center">
            <p>This request has already been sent. You can find it in My Requests.</p>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto">
      <Header title="Create New Request" action={{ label: 'Back to Dashboard', href: '/dashboard' }} />

      {bundle && (
        <p className="mt-6 rounded-lg bg-gray-50 p-3 text-sm">
          Based on the <strong>{bundle.name}</strong> bundle. Change anything you need.
        </p>
      )}
      {isError && (
        <p className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          We could not load this bundle. You can still describe what you need below.
        </p>
      )}
      {isLoading ? <LoadState isLoading what="this bundle" onRetry={refetch} /> : <RequestForm bundle={bundle} addOns={bundle?.addOns.filter((addOn) => wantedAddOns.includes(addOn))} />}
    </div>
  );
}
