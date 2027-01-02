import type { ShipmentTrackingEntry } from '@/lib/logistics-api';
import { readableCode } from '@/lib/status';

export function DeliveryHistory({ entries }: { entries: ShipmentTrackingEntry[] }) {
  return (
    <ol className="space-y-2" aria-label="Delivery history">
      {entries.map((entry) => (
        <li key={`${entry.status}-${entry.createdAt}`} className="flex items-start gap-3 text-sm">
          <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-primary" aria-hidden="true" />
          <span>
            {readableCode(entry.status)}
            <span className="block text-xs text-gray-500">{new Date(entry.createdAt).toLocaleString('en-NG')}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
