import { Banknote, Truck, Users, Zap } from 'lucide-react';
import { ProcurementCategory, type Bundle } from '@amana/core';

// Each tier has its own colour and icon, so they are told apart without reading
const TIER_STYLES: Record<string, { badge: string; accent: string; icon: string }> = {
  Basic: { badge: 'bg-gray-100 text-gray-800', accent: 'border-t-gray-400', icon: '★' },
  Standard: { badge: 'bg-blue-100 text-blue-900', accent: 'border-t-blue-600', icon: '★★' },
  Pro: { badge: 'bg-amber-100 text-amber-900', accent: 'border-t-amber-500', icon: '★★★' },
};
const OTHER_TIER = { badge: 'bg-gray-100 text-gray-800', accent: 'border-t-gray-300', icon: '' };

export const tierAccent = (tier: string) => (TIER_STYLES[tier] ?? OTHER_TIER).accent;

export function TierBadge({ tier }: { tier: string }) {
  const { badge, icon } = TIER_STYLES[tier] ?? OTHER_TIER;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${badge}`}>
      {icon && <span aria-hidden="true">{icon}</span>}
      {tier}
    </span>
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
