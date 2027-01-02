'use client';

import { useQuery } from '@tanstack/react-query';
import { ProjectList, ProjectRow } from '@/components/projects/project-row';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { ordersApi } from '@/lib/orders-api';
import { orderStage } from '@/lib/stages';
import { formatDate, formatNgn, orderRef, requestStatusLabel, requestTitle } from '@/lib/status';

interface OrderListProps {
  viewer: 'buyer' | 'vendor';
  emptyText: string;
}

const BASE_PATH = { buyer: '/dashboard/orders', vendor: '/vendor/orders' };

export function OrderList({ viewer, emptyText }: OrderListProps) {
  const { data: orders, isLoading, refetch } = useQuery({ queryKey: ['orders'], queryFn: ordersApi.list });

  if (!orders) return <LoadState isLoading={isLoading} what="your orders" onRetry={refetch} />;
  if (orders.length === 0) return <Card className="p-6 text-gray-600">{emptyText}</Card>;

  return (
    <ProjectList>
      {orders.map((order) => (
        <ProjectRow
          key={order.id}
          href={`${BASE_PATH[viewer]}/${order.id}`}
          title={requestTitle(order.request.description)}
          stage={orderStage(order.status, viewer)}
          details={`${orderRef(order)} · ${requestStatusLabel(order.status)} · ${formatDate(order.createdAt)}`}
          aside={<span className="font-semibold text-gray-900">{formatNgn(order.totalAmount)}</span>}
        />
      ))}
    </ProjectList>
  );
}
