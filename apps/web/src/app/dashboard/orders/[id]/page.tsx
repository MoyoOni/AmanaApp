'use client';

import { useParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { OrderView } from '@/components/orders/order-view';

export default function BuyerOrderPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto">
      <Header title="Order details" action={{ label: 'Back to Orders', href: '/dashboard/orders' }} />
      <div className="mt-6">
        <OrderView id={id} viewer="buyer" />
      </div>
    </div>
  );
}
