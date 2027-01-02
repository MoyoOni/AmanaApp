'use client';

import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { RequestStatusBadge } from '@/components/ui/status';
import { adminApi, type AdminOrder } from '@/lib/admin-api';
import { orderStatusesByHand, OrderStatus, PaymentStatus } from '@amana/core';
import { LoadState } from '@/components/ui/load-state';
import { Pager } from '@/components/ui/pager';
import { usePagedList } from '@/lib/use-paged-list';
import { errorMessage } from '@/lib/api';
import { toast } from 'sonner';
import { readableCode, orderRef, requestRef, formatDate } from '@/lib/status';
import { useIsAdmin } from '@/store/auth';

export default function AdminOrdersPage() {
  const isAdmin = useIsAdmin();
  const { rows: orders, filters, setFilters, refresh, isLoading, loadFailed, pager } = usePagedList('orders', adminApi.getAllOrders, {
    status: 'all',
    paymentStatus: 'all',
    unread: false as boolean,
  });

  const handleUpdateStatus = async (id: string, newStatus: AdminOrder['status']) => {
    if (!window.confirm(`Change this order to ${readableCode(newStatus)}?`)) return;

    try {
      await adminApi.updateOrderStatus(id, newStatus);
      await refresh();
    } catch (error) {
      toast.error(errorMessage(error, 'The order could not be changed. Please try again.'));
    }
  };

  if (isLoading) {
    return (
      <>
        <div className="flex items-center justify-center h-64">
          <p>Loading orders...</p>
        </div>
      </>
    );
  }

  if (loadFailed) {
    return <LoadState isLoading={false} what="the orders" onRetry={refresh} />;
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-4xl font-extrabold leading-none">Manage Orders</h1>
        <p className="mt-2 text-gray-600">Track and manage order fulfillment</p>
      </div>

      <Card className="p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <h2 className="text-2xl font-bold">All Orders</h2>
          
          <div className="flex flex-wrap gap-3">
            <select aria-label="Filter by status" 
              value={filters.status}
              onChange={(e) => setFilters({...filters, status: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              {Object.values(OrderStatus).map((status) => (
                <option key={status} value={status}>
                  {readableCode(status)}
                </option>
              ))}
            </select>
            
            <select aria-label="Filter by payments" 
              value={filters.paymentStatus}
              onChange={(e) => setFilters({...filters, paymentStatus: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Payments</option>
              {Object.values(PaymentStatus).map((status) => (
                <option key={status} value={status}>
                  {readableCode(status)}
                </option>
              ))}
            </select>

            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={filters.unread}
                onChange={(e) => setFilters({...filters, unread: e.target.checked})}
              />
              New messages only
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="phone-cards min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Request</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Buyer</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Vendor</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Est. Delivery</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payment</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-gray-50">
                  <td data-label="ID" className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{orderRef(order)}</td>
                  <td data-label="Request" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{requestRef(order.request)}</td>
                  <td data-label="Buyer" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{order.buyer.name}</td>
                  <td data-label="Vendor" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{order.quote.vendor?.legalName ?? 'N/A'}</td>
                  <td data-label="Amount" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">₦{order.totalAmount.toLocaleString()}</td>
                  <td data-label="Est. Delivery" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{order.quote.deliveryWindowEnd ? formatDate(order.quote.deliveryWindowEnd) : '-'}</td>
                  <td data-label="Status" className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={order.status} />
                  </td>
                  <td data-label="Payment" className="px-6 py-4 whitespace-nowrap">
                    {order.payments[0] ? <RequestStatusBadge status={order.payments[0].status} /> : 'None'}
                  </td>
                  <td data-label="Actions" className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                      {isAdmin && (
                        <select aria-label="Change status"
                          value={order.status}
                          disabled={orderStatusesByHand(order.status).length === 0}
                          onChange={(e) => handleUpdateStatus(order.id, e.target.value as AdminOrder['status'])}
                          className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                        >
                          {[order.status, ...orderStatusesByHand(order.status)].map((status) => (
                            <option key={status} value={status}>
                              {readableCode(status)}
                            </option>
                          ))}
                        </select>
                      )}
                      <Link href={`/admin/orders/${order.id}/messages`} className="self-center text-primary hover:underline">
                        Messages{order.unreadMessages > 0 && ` (${order.unreadMessages} new)`}
                      </Link>
                      <Link href={`/admin/orders/${order.id}/documents`} className="self-center text-primary hover:underline">
                        {isAdmin && order.status === 'IN_FULFILMENT' ? 'Approve delivery' : 'Documents'}
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-6 py-4 text-center text-sm text-gray-500">
                    No orders found matching your filters
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pager {...pager} />
      </Card>
    </>
  );
}