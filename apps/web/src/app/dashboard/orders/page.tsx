import { Header } from '@/components/layout/header';
import { OrderList } from '@/components/orders/order-list';

export default function BuyerOrdersPage() {
  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto">
      <Header title="My Orders" />
      <div className="mt-6">
        <OrderList basePath="/dashboard/orders" emptyText="You have no orders yet. Approve a quote on one of your requests to place one." />
      </div>
    </div>
  );
}
