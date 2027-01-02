import Link from 'next/link';
import { Card } from '@/components/ui/card';
import type { SourcingRequest } from '@/lib/sourcing-api';
import { orderRef, readableCode } from '@/lib/status';

const formatDateTime = (date: string) => new Date(date).toLocaleString('en-NG');

export function RequestHistory({ request }: { request: SourcingRequest }) {
  return (
    <Card className="p-6">
      <h2 className="text-xl font-semibold">History</h2>
      <ol className="mt-3 divide-y divide-gray-200 text-sm">
        <li className="py-3">
          Sent by {request.buyer.name}
          <span className="block text-gray-600">{formatDateTime(request.createdAt)}</span>
        </li>
        {request.statusChanges.map(({ id, quote, fromStatus, toStatus, actor, createdAt }) => (
          <li key={id} className="py-3">
            {quote ? `Quote from ${quote.vendor?.legalName ?? 'a vendor'}` : 'Request'}: {readableCode(fromStatus)} to {readableCode(toStatus)}
            <span className="block text-gray-600">
              {actor.name}, {formatDateTime(createdAt)}
            </span>
          </li>
        ))}
        {request.orders.map((order) => (
          <li key={order.id} className="py-3">
            {request.buyer.name} approved a quote.{' '}
            <Link href={`/admin/orders/${order.id}/messages`} className="text-primary hover:underline">
              Order {orderRef(order)}
            </Link>
            <span className="block text-gray-600">{formatDateTime(order.createdAt)}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
