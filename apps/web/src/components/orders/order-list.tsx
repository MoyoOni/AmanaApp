'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { RequestStatusBadge } from '@/components/ui/status';
import { ordersApi } from '@/lib/orders-api';
import { formatDate, formatNgn, orderRef } from '@/lib/status';

interface OrderListProps {
  basePath: string;
  emptyText: string;
}

export function OrderList({ basePath, emptyText }: OrderListProps) {
  const { data: orders, isLoading, refetch } = useQuery({ queryKey: ['orders'], queryFn: ordersApi.list });

  if (!orders) return <LoadState isLoading={isLoading} what="your orders" onRetry={refetch} />;
  if (orders.length === 0) return <Card className="p-6 text-center text-gray-600">{emptyText}</Card>;

  return (
    <ul className="space-y-3">
      {orders.map((order) => (
        <li key={order.id}>
          <Link href={`${basePath}/${order.id}`} className="block rounded-lg focus-visible:ring-2 focus-visible:ring-[#0F4C75]">
            <Card className="p-4 hover:border-[#0F4C75] transition-colors">
              <div className="flex justify-between items-start gap-4">
                <p className="font-medium text-gray-900 min-w-0 break-words line-clamp-2">{order.request.description}</p>
                <div className="flex-shrink-0">
                  <RequestStatusBadge status={order.status} />
                </div>
              </div>
              <div className="mt-2 flex justify-between text-sm text-gray-500">
                <span>
                  {orderRef(order)} · {formatDate(order.createdAt)}
                </span>
                <span className="font-semibold text-gray-900">{formatNgn(order.totalAmount)}</span>
              </div>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}
