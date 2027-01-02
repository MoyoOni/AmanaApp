'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { RequestStatusBadge } from '@/components/ui/status';
import { adminApi, type AdminOrder } from '@/lib/admin-api';
import { ORDER_STATUS_TRANSITIONS, OrderStatus, PaymentStatus } from '@amana/core';
import { LoadState } from '@/components/ui/load-state';
import { errorMessage } from '@/lib/api';
import { toast } from 'sonner';
import { readableCode, orderRef, requestRef } from '@/lib/status';

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [filters, setFilters] = useState({
    status: 'all',
    paymentStatus: 'all',
  });

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const data = await adminApi.getAllOrders({
          status: filters.status === 'all' ? undefined : filters.status,
        });
        setOrders(data);
        setLoadFailed(false);
      } catch {
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [filters.status, attempt]);

  const handleUpdateStatus = async (id: string, newStatus: AdminOrder['status']) => {
    if (!window.confirm(`Change this order to ${readableCode(newStatus)}?`)) return;

    try {
      await adminApi.updateOrderStatus(id, newStatus);
      // Update the local state
      setOrders(orders.map(order => 
        order.id === id ? { ...order, status: newStatus } : order
      ));
    } catch (error) {
      toast.error(errorMessage(error, 'The order could not be changed. Please try again.'));
    }
  };

  const filteredOrders = orders.filter(order => {
    return (
      (filters.status === 'all' || order.status === filters.status) &&
      (filters.paymentStatus === 'all' || order.payments[0]?.status === filters.paymentStatus)
    );
  });

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString();
  };

  if (loading) {
    return (
      <>
        <div className="flex items-center justify-center h-64">
          <p>Loading orders...</p>
        </div>
      </>
    );
  }

  if (loadFailed) {
    return <LoadState isLoading={false} what="the orders" onRetry={() => setAttempt((count) => count + 1)} />;
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Manage Orders</h1>
        <p className="text-gray-600">Track and manage order fulfillment</p>
      </div>

      <Card className="p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <h2 className="text-xl font-semibold">All Orders</h2>
          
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
              {filteredOrders.map((order) => (
                <tr key={order.id} className="hover:bg-gray-50">
                  <td data-label="ID" className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{orderRef(order)}</td>
                  <td data-label="Request" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{requestRef(order.request)}</td>
                  <td data-label="Buyer" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{order.buyer.name}</td>
                  <td data-label="Vendor" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{order.quote.vendor?.legalName ?? 'N/A'}</td>
                  <td data-label="Amount" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">₦{order.totalAmount.toLocaleString()}</td>
                  <td data-label="Est. Delivery" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{formatDate(order.quote.deliveryWindowEnd)}</td>
                  <td data-label="Status" className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={order.status} />
                  </td>
                  <td data-label="Payment" className="px-6 py-4 whitespace-nowrap">
                    {order.payments[0] ? <RequestStatusBadge status={order.payments[0].status} /> : 'None'}
                  </td>
                  <td data-label="Actions" className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <select aria-label="Change status"
                        value={order.status}
                        disabled={ORDER_STATUS_TRANSITIONS[order.status].length === 0}
                        onChange={(e) => handleUpdateStatus(order.id, e.target.value as AdminOrder['status'])}
                        className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                      >
                        {[order.status, ...ORDER_STATUS_TRANSITIONS[order.status]].map((status) => (
                          <option key={status} value={status}>
                            {readableCode(status)}
                          </option>
                        ))}
                      </select>
                      <Link href={`/admin/orders/${order.id}/messages`} className="self-center text-primary hover:underline">
                        Messages{order.unreadMessages > 0 && ` (${order.unreadMessages} new)`}
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-6 py-4 text-center text-sm text-gray-500">
                    No orders found matching your filters
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}