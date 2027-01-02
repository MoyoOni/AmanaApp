import { Banknote, Truck, Users, Zap } from 'lucide-react';
import { BUNDLE_TIERS, ProcurementCategory, type Bundle } from '@amana/core';
import { StageBars } from '@/components/projects/stage-mark';

// Basic fills one bar, Standard two and Pro three. A tier typed in by hand has no bars.
export function TierMark({ tier }: { tier: string }) {
  const size = BUNDLE_TIERS.findIndex((known) => known === tier) + 1;
  return (
    <p className="flex items-center justify-between gap-3 bg-primary px-5 py-3 font-display text-2xl font-extrabold uppercase leading-none text-white">
      {tier}
      {size > 0 && <StageBars done={size} total={BUNDLE_TIERS.length} />}
    </p>
  );
}

function priceRange(min?: number | null, max?: number | null) {
  if (min && max) return `₦${min.toLocaleString()} to ₦${max.toLocaleString()}`;
  if (min) return `From ₦${min.toLocaleString()}`;
  if (max) return `Up to ₦${max.toLocaleString()}`;
  return 'Price on request';
}

export function BundleFacts({ bundle }: { bundle: Bundle }) {
  const CapacityIcon = bundle.category === ProcurementCategory.SOLAR_POWER ? Zap : Users;
  const facts = [
    { icon: CapacityIcon, label: 'Made for', value: bundle.capacity },
    { icon: Banknote, label: 'Guide price', value: priceRange(bundle.priceMinNgn, bundle.priceMaxNgn) },
    { icon: Truck, label: 'Typical delivery', value: bundle.deliveryTime },
  ].filter(({ value }) => value);

  return (
    <dl className="space-y-2 text-sm">
      {facts.map(({ icon: Icon, label, value }) => (
        <div key={label} className="flex items-start gap-2">
          <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <dt className="text-gray-600">{label}:</dt>
          <dd className="font-medium text-gray-900">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
