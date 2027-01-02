'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@amana/ui';
import { logisticsApi, type Shipment, type ShipmentTrackingEntry } from '@/lib/logistics-api';
import { ShipmentStatus } from '@amana/core';
import { RequestStatusBadge } from '@/components/ui/status';
import { LoadState } from '@/components/ui/load-state';
import { errorMessage } from '@/lib/api';
import { toast } from 'sonner';
import { readableCode } from '@/lib/status';

export default function VendorLogisticsPage() {
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [trackingModalOpen, setTrackingModalOpen] = useState(false);
  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null);
  const [trackingHistory, setTrackingHistory] = useState<ShipmentTrackingEntry[] | null>(null);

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

  const handleStatusChange = async (id: string, newStatus: ShipmentStatus) => {
    if (!window.confirm(`Change this shipment to ${readableCode(newStatus)}?`)) return;

    try {
      const updatedShipment = await logisticsApi.updateShipmentStatus(id, newStatus);
      setShipments(shipments.map(s => s.id === id ? updatedShipment : s));
    } catch (error) {
      toast.error(errorMessage(error, 'The shipment could not be changed. Please try again.'));
    }
  };

  const handleViewTracking = async (shipmentId: string) => {
    try {
      const trackingInfo = await logisticsApi.getShipmentTracking(shipmentId);
      setTrackingHistory(trackingInfo.history);
      const shipment = shipments.find(s => s.id === shipmentId) || null;
      setSelectedShipment(shipment);
      setTrackingModalOpen(true);
    } catch (error) {
      toast.error(errorMessage(error, 'The tracking details could not be loaded. Please try again.'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p>Loading shipments...</p>
      </div>
    );
  }

  if (loadFailed) {
    return <LoadState isLoading={false} what="your shipments" onRetry={() => setAttempt((count) => count + 1)} />;
  }

  const filteredShipments = shipments.filter(shipment => {
    return selectedStatus === 'all' || shipment.status === selectedStatus;
  });

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">My Shipments</h1>
        <p className="text-gray-600">Manage and track your deliveries</p>
      </div>

      <div className="flex justify-between mb-6">
        <select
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
      </div>

      <Card className="p-6">
        <h2 className="text-xl font-semibold mb-4">Active Shipments</h2>
        
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Order</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Buyer</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Delivery Address</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tracking Ref</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ETA</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredShipments.map((shipment) => (
                <tr key={shipment.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{shipment.id.substring(0, 8)}...</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{shipment.orderId.substring(0, 8)}...</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{shipment.order.buyerId.substring(0, 8)}...</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 max-w-xs truncate">{shipment.deliveryAddress}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{shipment.trackingRef || '-'}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {shipment.eta ? new Date(shipment.eta).toLocaleDateString() : '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={shipment.status} />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex flex-col space-y-2">
                      <select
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
                      
                      <Button 
                        variant="secondary" 
                        size="sm"
                        onClick={() => handleViewTracking(shipment.id)}
                      >
                        Track
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredShipments.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-4 text-center text-sm text-gray-500">
                    No shipments found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Tracking Modal */}
      {trackingModalOpen && selectedShipment && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-96 overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold">Tracking Details</h3>
                <Button 
                  variant="ghost" 
                  onClick={() => setTrackingModalOpen(false)}
                >
                  Close
                </Button>
              </div>
              
              <div className="mb-4">
                <h4 className="font-medium">Shipment #{selectedShipment.id.substring(0, 8)}...</h4>
                <p className="text-sm text-gray-600">Order: {selectedShipment.orderId.substring(0, 8)}...</p>
                <p className="text-sm text-gray-600">Status: <RequestStatusBadge status={selectedShipment.status} /></p>
              </div>
              
              {trackingHistory && trackingHistory.length > 0 ? (
                <div className="space-y-3">
                  <h4 className="font-medium">Tracking History</h4>
                  <ul className="space-y-2">
                    {trackingHistory.map((entry, index) => (
                      <li key={index} className="flex items-start">
                        <div className="mr-3 mt-1 w-2 h-2 rounded-full bg-blue-500"></div>
                        <div>
                          <p className="font-medium">{readableCode(entry.status)}</p>
                          <p className="text-sm text-gray-600">{entry.details}</p>
                          <p className="text-xs text-gray-500">
                            {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : ''}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p>No tracking information available</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}