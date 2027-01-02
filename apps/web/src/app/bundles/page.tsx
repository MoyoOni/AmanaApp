'use client';

import { Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { BUNDLE_TIERS, type Bundle } from '@amana/core';
import { BundleFacts, TierBadge, tierAccent } from '@/components/bundles/bundle-facts';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Card } from '@/components/ui/card';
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
    <DashboardLayout title="Bundles & Catalogs">
      <Suspense>
        <Bundles />
      </Suspense>
    </DashboardLayout>
  );
}

function Bundles() {
  const category = useSearchParams().get('category');
  const { data: bundles, isLoading, refetch } = useQuery({
    queryKey: ['bundles'],
    queryFn: () => bundlesApi.getBundles({ isActive: true }),
  });

  if (!bundles) return <LoadState isLoading={isLoading} what="the bundles" onRetry={refetch} />;

  const inCategory = bundles.filter((bundle) => bundle.category === category).sort((a, b) => tierOrder(a) - tierOrder(b));

  return (
    <>
      <div className="mb-6">
        {category && (
          <Link href="/bundles" className="inline-flex min-h-11 items-center text-sm text-primary hover:underline">
            ← All categories
          </Link>
        )}
        <h2 className="text-2xl font-bold">{category ? categoryLabel(category) : 'Pre-configured Bundles'}</h2>
        <p className="text-gray-600">
          {category ? 'Choose the size that fits. You can change anything before you send your request.' : 'Choose a category to see what we offer.'}
        </p>
        <div className="mt-4">
          <VettedVendorsNote />
        </div>
      </div>

      {category ? <TierCards bundles={inCategory} /> : <CategoryCards bundles={bundles} />}
      {(category ? inCategory : bundles).length === 0 && (
        <div className="py-12 text-center">
          <h3 className="mb-1 text-lg font-medium text-gray-900">No bundles here yet</h3>
          <Link href="/requests/new" className="inline-flex min-h-11 items-center text-primary hover:underline">
            Describe what you need instead
          </Link>
        </div>
      )}
    </>
  );
}

function CategoryCards({ bundles }: { bundles: Bundle[] }) {
  const categories = [...new Set(bundles.map(({ category }) => category))];
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {categories.map((category) => {
        const count = bundles.filter((bundle) => bundle.category === category).length;
        return (
          <Link key={category} href={`/bundles?category=${category}`} className="block rounded-lg">
            <Card className="h-full p-6 hover:shadow-md">
              <h3 className="text-lg font-semibold text-gray-900">{categoryLabel(category)}</h3>
              <p className="mt-1 text-sm text-gray-600">
                {count} {count === 1 ? 'bundle' : 'bundles'}
              </p>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

function TierCards({ bundles }: { bundles: Bundle[] }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {bundles.map((bundle) => (
        <Card key={bundle.id} className={`flex flex-col border-t-4 p-6 ${tierAccent(bundle.tier)}`}>
          <div className="mb-3 flex items-start justify-between gap-3">
            <h3 className="text-lg font-semibold text-gray-900">{bundle.name}</h3>
            <TierBadge tier={bundle.tier} />
          </div>
          <p className="mb-4 text-sm text-gray-600">{bundle.description}</p>
          <ul className="mb-4 list-disc space-y-1 pl-5 text-sm">
            {bundle.components.slice(0, MAX_INCLUSIONS).map((item, index) => (
              <li key={index}>{item.name}</li>
            ))}
          </ul>
          {bundle.components.length > MAX_INCLUSIONS && (
            <p className="mb-4 text-sm text-gray-600">and {bundle.components.length - MAX_INCLUSIONS} more</p>
          )}
          <BundleFacts bundle={bundle} />
          <Link
            href={`/bundles/${bundle.id}`}
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 font-medium text-white hover:opacity-90"
          >
            See {bundle.name}
          </Link>
        </Card>
      ))}
    </div>
  );
}
