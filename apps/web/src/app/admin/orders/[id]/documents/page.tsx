'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { RecordFiles } from '@/components/files/record-files';
import { ApproveDelivery } from '@/components/orders/approve-delivery';
import { Card } from '@/components/ui/card';
import { LoadState } from '@/components/ui/load-state';
import { ordersApi } from '@/lib/orders-api';
import { orderRef } from '@/lib/status';
import { useIsAdmin } from '@/store/auth';

export default function AdminOrderDocumentsPage() {
  const isAdmin = useIsAdmin();
  const { id } = useParams<{ id: string }>();
  const { data: order, isLoading, refetch } = useQuery({ queryKey: ['orders', id], queryFn: () => ordersApi.get(id) });

  if (!order) return <LoadState isLoading={isLoading} what="the documents" onRetry={refetch} />;

  return (
    <>
      <div className="mb-6">
        <h1 className="text-4xl font-extrabold leading-none">Documents for {orderRef(order)}</h1>
        <Link href="/admin/orders" className="inline-flex min-h-11 items-center text-sm text-primary hover:underline">
          Back to Orders
        </Link>
      </div>
      <Card className="p-4 sm:p-6">
        <p className="mb-4">The buyer sees everything added here. The vendor does not.</p>
        <RecordFiles
          owner="orders"
          ownerId={order.id}
          files={order.attachments ?? []}
          canAdd={isAdmin}
          empty="No documents yet. Add invoices, receipts, delivery notes or photos."
          addedBy={(file) =>
            [file.uploadedBy === order.buyer.id ? 'Added by the buyer' : 'Added by Amana', file.isDeliveryProof && 'Proof of delivery'].filter(Boolean).join(' · ')
          }
        />
      </Card>
      {isAdmin && order.status === 'IN_FULFILMENT' && <ApproveDelivery order={order} />}
    </>
  );
}
