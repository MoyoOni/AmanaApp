import { BuyerPage } from '@/components/layout/buyer-page';
import { OrderList } from '@/components/orders/order-list';

export default function BuyerOrdersPage() {
  return (
    <BuyerPage title="Orders" intro="Quotes you have approved.">
      <OrderList viewer="buyer" emptyText="You have no orders yet. Approve a quote on one of your requests to place one." />
    </BuyerPage>
  );
}
