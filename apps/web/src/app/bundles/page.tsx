'use client';

import { Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { BUNDLE_TIERS, type Bundle } from '@amana/core';
import { ChevronRight } from 'lucide-react';
import { BundleFacts, TierMark } from '@/components/bundles/bundle-facts';
import { BuyerPage } from '@/components/layout/buyer-page';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { LoadState } from '@/components/ui/load-state';
import { VettedVendorsNote } from '@/components/ui/trust-note';
import { bundlesApi } from '@/lib/bundles-api';
import { categoryLabel } from '@/lib/status';

const MAX_INCLUSIONS = 5;

// Basic, Standard, Pro, then any tier typed in by hand
const tierOrder = ({ tier }: Bundle) => {
  const position = BUNDLE_TIERS.findIndex((known) => known === tier);
  return position === -1 ? BUNDLE_TIERS.length : position;
};

export default function BundlesPage() {
  // next build requires a Suspense boundary around useSearchParams
  return (
    <Suspense>
      <Bundles />
    </Suspense>
  );
}

function Bundles() {
  const category = useSearchParams().get('category');
  const { data: bundles, isLoading, refetch } = useQuery({
    queryKey: ['bundles'],
    queryFn: () => bundlesApi.getBundles({ isActive: true }),
  });

  const shown = (bundles ?? []).filter((bundle) => !category || bundle.category === category).sort((a, b) => tierOrder(a) - tierOrder(b));

  return (
    <BuyerPage
      title={category ? categoryLabel(category) : 'Bundles'}
      intro={
        category
          ? 'Choose the size that fits. You can change anything before you send your request.'
          : 'Ready-made sets for common projects. Choose a category to see what we offer.'
      }
      back={category ? { label: 'All categories', href: '/bundles' } : undefined}
    >
      {!bundles ? (
        <LoadState isLoading={isLoading} what="the bundles" onRetry={refetch} />
      ) : shown.length === 0 ? (
        <Card className="p-6">
          <h2 className="text-2xl font-bold">No bundles here yet</h2>
          <LinkButton href="/requests/new" className="mt-4">
            Describe what you need instead
          </LinkButton>
        </Card>
      ) : category ? (
        <TierCards bundles={shown} />
      ) : (
        <CategoryList bundles={bundles} />
      )}
      <VettedVendorsNote />
    </BuyerPage>
  );
}

function CategoryList({ bundles }: { bundles: Bundle[] }) {
  const categories = [...new Set(bundles.map(({ category }) => category))];
  return (
    <ul className="divide-y-2 divide-surface overflow-hidden rounded-lg bg-white">
      {categories.map((category) => {
        const count = bundles.filter((bundle) => bundle.category === category).length;
        return (
          <li key={category}>
            <Link href={`/bundles?category=${category}`} className="group flex items-stretch -outline-offset-4">
              <span className="flex w-28 shrink-0 flex-col items-center justify-center bg-primary py-4 font-display uppercase text-white" aria-hidden="true">
                <span className="text-4xl font-extrabold leading-none">{count}</span>
                <span className="text-lg font-bold leading-none">{count === 1 ? 'size' : 'sizes'}</span>
              </span>
              <span className="flex flex-1 items-center justify-between gap-4 px-4 lg:px-6">
                <span className="font-display text-3xl font-bold leading-none group-hover:underline">
                  {categoryLabel(category)}
                  <span className="sr-only">
                    , {count} {count === 1 ? 'size' : 'sizes'}
                  </span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function TierCards({ bundles }: { bundles: Bundle[] }) {
  return (
    <ul className="grid items-stretch gap-3 md:grid-cols-2 lg:grid-cols-3">
      {bundles.map((bundle) => (
        <li key={bundle.id} className="flex flex-col overflow-hidden rounded-lg bg-white">
          <TierMark tier={bundle.tier} />
          <div className="flex flex-1 flex-col p-5">
            <h2 className="text-2xl font-bold leading-tight">{bundle.name}</h2>
            <p className="mb-4 mt-1 text-gray-600">{bundle.description}</p>
            <ul className="mb-4 list-disc space-y-1 pl-5">
              {bundle.components.slice(0, MAX_INCLUSIONS).map((item, index) => (
                <li key={index}>{item.name}</li>
              ))}
              {bundle.components.length > MAX_INCLUSIONS && <li>{bundle.components.length - MAX_INCLUSIONS} more</li>}
            </ul>
            <div className="mb-5 mt-auto">
              <BundleFacts bundle={bundle} />
            </div>
            <LinkButton href={`/bundles/${bundle.id}`}>See {bundle.name}</LinkButton>
          </div>
        </li>
      ))}
    </ul>
  );
}
