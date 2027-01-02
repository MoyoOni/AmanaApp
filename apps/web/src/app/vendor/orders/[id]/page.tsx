'use client';

import { useParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { OrderView } from '@/components/orders/order-view';

export default function VendorOrderPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="max-w-4xl mx-auto">
      <Header title="Order details" action={{ label: 'Back to Orders', href: '/vendor/orders' }} />
      <div className="mt-6">
        <OrderView id={id} viewer="vendor" />
      </div>
    </div>
  );
}
