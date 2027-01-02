'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { OrderMessages } from '@/components/orders/order-messages';

export default function AdminOrderMessagesPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <>
      <div className="mb-6">
        <h1 className="text-4xl font-extrabold leading-none">Order messages</h1>
        <p className="text-gray-600 break-all">Order {id}</p>
        <Link href="/admin/orders" className="inline-flex min-h-11 items-center text-sm text-primary hover:underline">
          Back to Orders
        </Link>
      </div>
      <OrderMessages orderId={id} viewer="staff" />
    </>
  );
}
