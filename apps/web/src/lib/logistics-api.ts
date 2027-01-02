import { apiClient } from './api-client';
import { ShipmentStatus } from '@amana/core';

export interface Shipment {
  id: string;
  orderId: string;
  vendorId: string;
  pickupAddress?: string;
  deliveryAddress: string;
  carrierName?: string;
  carrierPhone?: string;
  trackingRef?: string;
  eta?: string;
  status: ShipmentStatus;
  verifiedAt?: string;
  verifiedBy?: string;
  createdAt: string;
  updatedAt: string;
  order: {
    id: string;
    number: number;
    requestId: string;
    buyerId: string;
    // Only in lists
    buyer?: { name: string };
    totalAmount: number;
    status: string;
  };
  vendor: {
    id: string;
    legalName: string;
    contactName: string;
  };
  attachments: Array<{
    id: string;
    fileUrl: string;
    fileName: string;
    fileType: string;
    sizeBytes: number;
    description?: string;
    uploadedBy: string;
    createdAt: string;
  }>;
}

export interface ShipmentTrackingEntry {
  status: keyof typeof ShipmentStatus;
  createdAt: string;
}

interface CreateShipmentDto {
  orderId: string;
  vendorId: string;
  pickupAddress?: string;
  deliveryAddress: string;
  carrierName?: string;
  carrierPhone?: string;
  trackingRef?: string;
  eta?: string;
}

interface UpdateShipmentDto {
  status?: ShipmentStatus;
  carrierName?: string;
  carrierPhone?: string;
  trackingRef?: string;
  eta?: string;
  deliveryAddress?: string;
  verifiedAt?: string;
  verifiedBy?: string;
}

export const logisticsApi = {
  // Create a new shipment
  createShipment(shipmentData: CreateShipmentDto): Promise<Shipment> {
    return apiClient.post('/logistics/shipments', shipmentData);
  },

  // Get all shipments with optional filters
  getShipments(params?: {
    status?: ShipmentStatus;
    orderId?: string;
    vendorId?: string;
    trackingRef?: string;
  }): Promise<Shipment[]> {
    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.append('status', params.status);
    if (params?.orderId) queryParams.append('orderId', params.orderId);
    if (params?.vendorId) queryParams.append('vendorId', params.vendorId);
    if (params?.trackingRef) queryParams.append('trackingRef', params.trackingRef);
    
    return apiClient.get(`/logistics/shipments?${queryParams.toString()}`);
  },

  // Get a specific shipment by ID
  getShipment(id: string): Promise<Shipment> {
    return apiClient.get(`/logistics/shipments/${id}`);
  },

  // Update a shipment
  updateShipment(id: string, shipmentData: UpdateShipmentDto): Promise<Shipment> {
    return apiClient.patch(`/logistics/shipments/${id}`, shipmentData);
  },

  // Update shipment status
  updateShipmentStatus(id: string, status: ShipmentStatus): Promise<Shipment> {
    return apiClient.patch(`/logistics/shipments/${id}/status`, { status });
  },

  // Get shipment tracking history
  getShipmentTracking(id: string): Promise<{
    shipment: Shipment;
    history: ShipmentTrackingEntry[];
  }> {
    return apiClient.get(`/logistics/shipments/${id}/tracking`);
  },
};