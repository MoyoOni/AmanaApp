'use client';

import Link from 'next/link';
import { Button } from '@amana/ui';

import { Card } from '@/components/ui/card';
import { requestTitle } from '@/lib/status';
import { removeWaiting, useWaitingRequests } from '@/lib/waiting-requests';

export function WaitingRequests() {
  const items = useWaitingRequests((state) => state.items);
  if (items.length === 0) return null;

  return (
    <section className="mt-6 space-y-3" aria-label="Not sent yet">
      <h2 className="font-semibold">Not sent yet</h2>
      {items.map((item) => (
        <Card key={item.id} className="p-4">
          <p className="font-medium">{item.values.description ? requestTitle(item.values.description) : 'Untitled draft'}</p>
          <p className={`mt-1 text-sm ${item.refusedBecause ? 'text-red-700' : 'text-gray-600'}`}>
            {item.refusedBecause
              ? `This could not be sent: ${item.refusedBecause}`
              : `Saved on this device. We’ll send ${item.isDraft ? 'this draft' : 'this request'} as soon as you reconnect.`}
          </p>
          <div className="mt-3 flex items-center gap-3">
            <Link href={`/requests/new?waiting=${item.id}`} className="inline-flex min-h-11 items-center text-primary hover:underline">
              Edit
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => window.confirm('Remove this request? It has not been sent to Amana.') && removeWaiting(item.id)}
            >
              Remove
            </Button>
          </div>
        </Card>
      ))}
    </section>
  );
}
