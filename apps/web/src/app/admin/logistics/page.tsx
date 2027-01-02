'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@amana/ui';
import { adminApi, type AdminOrder } from '@/lib/admin-api';
import { logisticsApi, type Shipment } from '@/lib/logistics-api';
import { OrderStatus, ShipmentStatus, UNPAID_ORDER_STATUSES } from '@amana/core';
import { RequestStatusBadge } from '@/components/ui/status';
import { LoadState } from '@/components/ui/load-state';
import { errorMessage } from '@/lib/api';
import { toast } from 'sonner';
import { readableCode, orderRef, formatDate } from '@/lib/status';
import { useIsAdmin } from '@/store/auth';

// Delivery starts only after payment
const canShip = ({ quote, status }: AdminOrder) =>
  Boolean(quote.vendorId) && status !== OrderStatus.CANCELLED && !UNPAID_ORDER_STATUSES.some((unpaid) => unpaid === status);

export default function AdminLogisticsPage() {
  const isAdmin = useIsAdmin();
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  
  const [formData, setFormData] = useState({
    orderId: '',
    vendorId: '',
    pickupAddress: '',
    deliveryAddress: '',
    carrierName: '',
    carrierPhone: '',
    trackingRef: '',
    eta: '',
  });

  useEffect(() => {
    const fetchShipments = async () => {
      try {
        const data = await logisticsApi.getShipments({
          status: selectedStatus === 'all' ? undefined : selectedStatus as ShipmentStatus,
        });
        setShipments(data);
        setLoadFailed(false);
      } catch {
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchShipments();
  }, [selectedStatus, attempt]);

  const openCreateForm = async () => {
    try {
      setOrders((await adminApi.getEveryOrder()).filter(canShip));
      setShowCreateForm(true);
    } catch (error) {
      toast.error(errorMessage(error, 'The orders could not be loaded. Please try again.'));
    }
  };

  const handleOrderChange = (orderId: string) => {
    const order = orders.find(({ id }) => id === orderId);
    setFormData(prev => ({
      ...prev,
      orderId,
      vendorId: order?.quote.vendorId ?? '',
      deliveryAddress: order?.request.deliveryAddress ?? '',
    }));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const newShipment = await logisticsApi.createShipment({
        ...formData,
        eta: formData.eta ? new Date(formData.eta).toISOString() : undefined,
      });
      setShipments([newShipment, ...shipments]);
      
      // Reset form
      setFormData({
        orderId: '',
        vendorId: '',
        pickupAddress: '',
        deliveryAddress: '',
        carrierName: '',
        carrierPhone: '',
        trackingRef: '',
        eta: '',
      });
      setShowCreateForm(false);
    } catch (error) {
      toast.error(errorMessage(error, 'The shipment could not be created. Please try again.'));
    }
  };

  const handleStatusChange = async (id: string, newStatus: ShipmentStatus) => {
    if (!window.confirm(`Change this shipment to ${readableCode(newStatus)}?`)) return;

    try {
      const updatedShipment = await logisticsApi.updateShipmentStatus(id, newStatus);
      setShipments(shipments.map(s => s.id === id ? { ...s, status: updatedShipment.status } : s));
    } catch (error) {
      toast.error(errorMessage(error, 'The shipment could not be changed. Please try again.'));
    }
  };

  if (loading) {
    return (
      <>
        <div className="flex items-center justify-center h-64">
          <p>Loading shipments...</p>
        </div>
      </>
    );
  }

  if (loadFailed) {
    return <LoadState isLoading={false} what="the shipments" onRetry={() => setAttempt((count) => count + 1)} />;
  }

  const filteredShipments = shipments.filter(shipment => {
    return selectedStatus === 'all' || shipment.status === selectedStatus;
  });

  return (
    <>
      <div className="mb-6">
        <h1 className="text-4xl font-extrabold leading-none">Logistics & Shipments</h1>
        <p className="mt-2 text-gray-600">Manage order deliveries, tracking, and acceptance</p>
      </div>

      <div className="flex justify-between mb-6">
        <select aria-label="Filter by status"
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm"
        >
          <option value="all">All Statuses</option>
          {Object.values(ShipmentStatus).map(status => (
            <option key={status} value={status}>
              {readableCode(status)}
            </option>
          ))}
        </select>
        
        {isAdmin && (
          <Button 
            variant="primary" 
            onClick={() => (showCreateForm ? setShowCreateForm(false) : openCreateForm())}
          >
            {showCreateForm ? 'Cancel' : 'Create Shipment'}
          </Button>
        )}
      </div>

      {showCreateForm && (
        <Card className="p-6 mb-6">
          <h2 className="text-2xl font-bold mb-4">Create New Shipment</h2>
          
          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div className="md:col-span-2">
                <label htmlFor="order-id" className="block text-sm font-medium text-gray-700 mb-1">Order</label>
                <select
                  id="order-id"
                  value={formData.orderId}
                  onChange={(e) => handleOrderChange(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  required
                >
                  <option value="">Choose a paid order</option>
                  {orders.map((order) => (
                    <option key={order.id} value={order.id}>
                      {orderRef(order)}: {order.quote.vendor?.legalName} to {order.buyer.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pickup-address" className="block text-sm font-medium text-gray-700 mb-1">Pickup Address</label>
                <input
                  id="pickup-address"
                  type="text"
                  name="pickupAddress"
                  value={formData.pickupAddress}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>
              
              <div>
                <label htmlFor="delivery-address" className="block text-sm font-medium text-gray-700 mb-1">Delivery Address</label>
                <input
                  id="delivery-address"
                  type="text"
                  name="deliveryAddress"
                  value={formData.deliveryAddress}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  required
                />
              </div>
              
              <div>
                <label htmlFor="carrier-name" className="block text-sm font-medium text-gray-700 mb-1">Carrier Name</label>
                <input
                  id="carrier-name"
                  type="text"
                  name="carrierName"
                  value={formData.carrierName}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>
              
              <div>
                <label htmlFor="carrier-phone" className="block text-sm font-medium text-gray-700 mb-1">Carrier Phone</label>
                <input
                  id="carrier-phone"
                  type="text"
                  name="carrierPhone"
                  value={formData.carrierPhone}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>
              
              <div>
                <label htmlFor="tracking-reference" className="block text-sm font-medium text-gray-700 mb-1">Tracking Reference</label>
                <input
                  id="tracking-reference"
                  type="text"
                  name="trackingRef"
                  value={formData.trackingRef}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>
              
              <div>
                <label htmlFor="eta" className="block text-sm font-medium text-gray-700 mb-1">ETA</label>
                <input
                  id="eta"
                  type="datetime-local"
                  name="eta"
                  value={formData.eta}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>
            </div>
            
            <Button type="submit" variant="primary">Create Shipment</Button>
          </form>
        </Card>
      )}

      <Card className="p-6">
        <h2 className="text-2xl font-bold mb-4">Shipments</h2>
        
        <div className="overflow-x-auto">
          <table className="phone-cards min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Order</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Vendor</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Carrier</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tracking</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ETA</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                {isAdmin && <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredShipments.map((shipment) => (
                <tr key={shipment.id} className="hover:bg-gray-50">
                  <td data-label="Order" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{orderRef(shipment.order)}</td>
                  <td data-label="Vendor" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{shipment.vendor.legalName}</td>
                  <td data-label="Carrier" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {shipment.carrierName || '-'}<br />
                    <span className="text-gray-400">{shipment.carrierPhone || '-'}</span>
                  </td>
                  <td data-label="Tracking" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{shipment.trackingRef || '-'}</td>
                  <td data-label="ETA" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {shipment.eta ? formatDate(shipment.eta) : '-'}
                  </td>
                  <td data-label="Status" className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={shipment.status} />
                  </td>
                  {isAdmin && (
                    <td data-label="Actions" className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex flex-col space-y-2">
                        <select aria-label="Change status"
                          value={shipment.status}
                          onChange={(e) => handleStatusChange(shipment.id, e.target.value as ShipmentStatus)}
                          className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                        >
                          {Object.values(ShipmentStatus).map(status => (
                            <option key={status} value={status}>
                              {readableCode(status)}
                            </option>
                          ))}
                        </select>
                        
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {filteredShipments.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-4 text-center text-sm text-gray-500">
                    No shipments found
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