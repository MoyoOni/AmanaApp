'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Button } from '@amana/ui';
import { bundlesApi } from '@/lib/bundles-api';
import { Bundle, ProcurementCategory } from '@amana/core';
import Link from 'next/link';
import { VettedVendorsNote } from '@/components/ui/trust-note';
import { LoadState } from '@/components/ui/load-state';
import { categoryLabel } from '@/lib/status';

export default function BundlesPage() {
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedTier, setSelectedTier] = useState<string>('all');
  
  useEffect(() => {
    const fetchBundles = async () => {
      try {
        const data = await bundlesApi.getBundles({
          category: selectedCategory === 'all' ? undefined : selectedCategory,
          tier: selectedTier === 'all' ? undefined : selectedTier,
          isActive: true,
        });
        setBundles(data);
        setLoadFailed(false);
      } catch {
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchBundles();
  }, [selectedCategory, selectedTier, attempt]);

  const categories = Object.values(ProcurementCategory);
  const tiers = [...new Set(bundles.map(b => b.tier))].filter(tier => tier);

  const filteredBundles = bundles.filter(bundle => {
    return (
      (selectedCategory === 'all' || bundle.category === selectedCategory) &&
      (selectedTier === 'all' || bundle.tier === selectedTier)
    );
  });

  if (loading) {
    return (
      <DashboardLayout title="Bundles & Catalogs">
        <div className="flex items-center justify-center h-64">
          <p>Loading bundles...</p>
        </div>
      </DashboardLayout>
    );
  }

  if (loadFailed) {
    return <LoadState isLoading={false} what="the bundles" onRetry={() => setAttempt((count) => count + 1)} />;
  }

  return (
    <DashboardLayout title="Bundles & Catalogs">
      <div className="mb-6">
        <h2 className="text-2xl font-bold">Pre-configured Bundles</h2>
        <p className="text-gray-600">Browse and select from our pre-configured procurement bundles</p>
        <div className="mt-4">
          <VettedVendorsNote />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div>
          <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-1">Category</label>
          <select
            id="category"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
          >
            <option value="all">All Categories</option>
            {categories.map(category => (
              <option key={category} value={category}>
                {categoryLabel(category)}
              </option>
            ))}
          </select>
        </div>
        
        <div>
          <label htmlFor="tier" className="block text-sm font-medium text-gray-700 mb-1">Tier</label>
          <select
            id="tier"
            value={selectedTier}
            onChange={(e) => setSelectedTier(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
          >
            <option value="all">All Tiers</option>
            {tiers.map(tier => (
              <option key={tier} value={tier}>{tier}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredBundles.length > 0 ? (
          filteredBundles.map((bundle) => (
            <Card key={bundle.id} className="p-6">
              <div className="flex justify-between items-start mb-3">
                <h3 className="text-lg font-semibold text-gray-900">{bundle.name}</h3>
                <span className={`px-2 py-1 text-xs rounded-full ${
                  bundle.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                }`}>
                  {bundle.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              
              <p className="text-sm text-gray-600 mb-4">{bundle.description}</p>
              
              <div className="mb-4">
                <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Category</div>
                <div className="text-sm font-medium">{categoryLabel(bundle.category)}</div>
              </div>
              
              <div className="mb-4">
                <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Tier</div>
                <div className="text-sm font-medium">{bundle.tier}</div>
              </div>
              
              <div className="mb-4">
                <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Components</div>
                <div className="text-sm">{bundle.components.length} items included</div>
              </div>
              
              <div className="mb-4">
                <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Price Range</div>
                <div className="text-sm font-semibold">
                  ₦{bundle.priceMinNgn?.toLocaleString() || '0'} - ₦{bundle.priceMaxNgn?.toLocaleString() || '∞'}
                </div>
              </div>
              
              <div className="mt-4">
                <Link href={`/requests/new?bundleId=${bundle.id}`} passHref>
                  <Button variant="primary" className="w-full">
                    Use This Bundle
                  </Button>
                </Link>
              </div>
            </Card>
          ))
        ) : (
          <div className="col-span-full text-center py-12">
            <h3 className="text-lg font-medium text-gray-900 mb-1">No bundles found</h3>
            <p className="text-gray-500">Try changing your filters or check back later</p>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}