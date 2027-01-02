'use client';

import { useParams } from 'next/navigation';
import { BuyerPage } from '@/components/layout/buyer-page';
import { OrderMessages } from '@/components/orders/order-messages';
import { OrderView } from '@/components/orders/order-view';

export default function BuyerOrderPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <BuyerPage title="Your order" back={{ label: 'Orders', href: '/dashboard/orders' }}>
      <OrderView id={id} viewer="buyer" />
      <OrderMessages orderId={id} viewer="buyer" />
    </BuyerPage>
  );
}
