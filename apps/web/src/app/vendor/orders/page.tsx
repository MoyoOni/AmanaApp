import { Header } from '@/components/layout/header';
import { OrderList } from '@/components/orders/order-list';

export default function VendorOrdersPage() {
  return (
    <div className="max-w-4xl mx-auto">
      <Header title="Orders" />
      <div className="mt-6">
        <OrderList basePath="/vendor/orders" emptyText="You have no orders yet. One appears here when a buyer approves your quote." />
      </div>
    </div>
  );
}
