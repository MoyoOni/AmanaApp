'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import type { BundleAddOn } from '@amana/core';
import { BundleFacts } from '@/components/bundles/bundle-facts';
import { BuyerPage } from '@/components/layout/buyer-page';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { LoadState } from '@/components/ui/load-state';
import { VettedVendorsNote } from '@/components/ui/trust-note';
import { bundlesApi } from '@/lib/bundles-api';
import { readableCode } from '@/lib/status';

export default function BundlePage() {
  const { id } = useParams<{ id: string }>();
  const [addOns, setAddOns] = useState<BundleAddOn[]>([]);
  const { data: bundle, isLoading, refetch } = useQuery({ queryKey: ['bundle', id], queryFn: () => bundlesApi.getBundle(id), retry: 1 });

  if (!bundle) {
    return (
      <BuyerPage title="Bundle" back={{ label: 'Bundles', href: '/bundles' }}>
        <LoadState isLoading={isLoading} what="this bundle" onRetry={refetch} />
      </BuyerPage>
    );
  }

  const requestUrl = `/requests/new?bundleId=${bundle.id}${addOns.length > 0 ? `&addOns=${addOns.join(',')}` : ''}`;

  return (
    <BuyerPage
      title={bundle.name}
      intro={bundle.description}
      back={{ label: 'Other sizes', href: `/bundles?category=${bundle.category}` }}
    >
      <Card className="max-w-3xl space-y-6 p-5 sm:p-6">
        <BundleFacts bundle={bundle} />

        <details open className="border-t border-gray-200 pt-4">
          <summary className="min-h-11 cursor-pointer font-semibold">What is included? ({bundle.components.length})</summary>
          <ul className="divide-y divide-gray-200 text-sm">
            {bundle.components.map((item, index) => (
              <li key={index} className="flex justify-between gap-4 py-3">
                <span>
                  <span className="font-medium">{item.name}</span>
                  {item.description && <span className="block text-gray-600">{item.description}</span>}
                </span>
                <span className="shrink-0">
                  {item.quantity} {item.unit}
                </span>
              </li>
            ))}
          </ul>
        </details>

        {bundle.notIncluded && (
          <details className="border-t border-gray-200 pt-4">
            <summary className="min-h-11 cursor-pointer font-semibold">What is not included?</summary>
            <p className="whitespace-pre-line text-sm">{bundle.notIncluded}</p>
          </details>
        )}

        {bundle.addOns.length > 0 && (
          <fieldset className="border-t border-gray-200 pt-4">
            <legend className="sr-only">Optional add-ons</legend>
            <p className="font-semibold">Optional add-ons</p>
            <p className="text-sm text-gray-600">We will add these to your request.</p>
            {bundle.addOns.map((addOn) => (
              <label key={addOn} className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  checked={addOns.includes(addOn)}
                  onChange={(e) => setAddOns(e.target.checked ? [...addOns, addOn] : addOns.filter((other) => other !== addOn))}
                />
                {readableCode(addOn)}
              </label>
            ))}
          </fieldset>
        )}

        {bundle.isActive ? (
          <LinkButton href={requestUrl} variant="accent" className="min-h-13 w-full font-display text-2xl font-bold sm:w-auto sm:px-10">
            Request this Bundle
          </LinkButton>
        ) : (
          <p className="rounded-lg bg-surface p-3 text-sm">This bundle is no longer offered.</p>
        )}
        <VettedVendorsNote />
      </Card>
    </BuyerPage>
  );
}
