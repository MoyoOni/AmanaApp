'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { AdminLayout } from '../layout';
import { Button } from '@amana/ui';
import { RequestStatusBadge } from '@/components/ui/status';
import { adminApi } from '@/lib/admin-api';

interface AdminOrder {
  id: string;
  requestId: string;
  quoteId: string;
  buyer: {
    name: string;
  };
  vendor: {
    name: string;
  };
  totalAmount: number;
  status: string;
  createdAt: string;
  estimatedDelivery?: string;
  escrowStatus?: string;
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    status: 'all',
    escrowStatus: 'all',
  });

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const data = await adminApi.getAllOrders({
          status: filters.status === 'all' ? undefined : filters.status,
          escrowStatus: filters.escrowStatus === 'all' ? undefined : filters.escrowStatus,
        });
        setOrders(data);
      } catch (error) {
        console.error('Error fetching orders:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [filters.status, filters.escrowStatus]);

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      await adminApi.updateOrderStatus(id, newStatus);
      // Update the local state
      setOrders(orders.map(order => 
        order.id === id ? { ...order, status: newStatus } : order
      ));
    } catch (error) {
      console.error('Error updating order status:', error);
    }
  };

  const filteredOrders = orders.filter(order => {
    return (
      (filters.status === 'all' || order.status.toLowerCase() === filters.status.toLowerCase()) &&
      (filters.escrowStatus === 'all' || (order.escrowStatus || '').toLowerCase() === filters.escrowStatus.toLowerCase())
    );
  });

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString();
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <p>Loading orders...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Manage Orders</h1>
        <p className="text-gray-600">Track and manage order fulfillment</p>
      </div>

      <Card className="p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <h2 className="text-xl font-semibold">All Orders</h2>
          
          <div className="flex flex-wrap gap-3">
            <select 
              value={filters.status}
              onChange={(e) => setFilters({...filters, status: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="fulfillment">Fulfillment</option>
              <option value="in_transit">In Transit</option>
              <option value="delivered">Delivered</option>
              <option value="closed">Closed</option>
              <option value="disputed">Disputed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            
            <select 
              value={filters.escrowStatus}
              onChange={(e) => setFilters({...filters, escrowStatus: e.target.value})}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Escrow</option>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
              <option value="released">Released</option>
              <option value="settled">Settled</option>
              <option value="refunded">Refunded</option>
            </select>
            
            <Button variant="primary">Export Data</Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Request</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Buyer</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Vendor</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Est. Delivery</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Escrow</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredOrders.map((order) => (
                <tr key={order.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{order.id.substring(0, 8)}...</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{order.requestId.substring(0, 8)}...</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{order.buyer.name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{order.vendor.name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">₦{order.totalAmount.toLocaleString()}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{formatDate(order.estimatedDelivery)}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={order.status.toLowerCase()} />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                      ${order.escrowStatus === 'settled' ? 'bg-green-100 text-green-800' : 
                        order.escrowStatus === 'paid' ? 'bg-blue-100 text-blue-800' : 
                        order.escrowStatus === 'released' ? 'bg-purple-100 text-purple-800' :
                        'bg-yellow-100 text-yellow-800'}`}>
                      {order.escrowStatus ? order.escrowStatus.charAt(0).toUpperCase() + order.escrowStatus.slice(1) : 'N/A'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <Button 
                        variant="secondary" 
                        size="sm"
                        onClick={() => console.log(`Viewing order ${order.id}`)}
                      >
                        View
                      </Button>
                      <select
                        value={order.status.toLowerCase()}
                        onChange={(e) => handleUpdateStatus(order.id, e.target.value)}
                        className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                      >
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="fulfillment">Fulfillment</option>
                        <option value="in_transit">In Transit</option>
                        <option value="delivered">Delivered</option>
                        <option value="closed">Closed</option>
                        <option value="disputed">Disputed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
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
    </AdminLayout>
  );
}