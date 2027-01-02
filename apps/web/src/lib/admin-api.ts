import type { OrderStatus, PaymentStatus } from '@amana/core';

import { apiClient } from './api-client';

export interface AdminStats {
  totalRequests: number;
  pendingQuotes: number;
  activeVendors: number;
  totalOrders: number;
}

export interface AdminRequest {
  id: string;
  number: number;
  description: string;
  category: string;
  buyer: {
    name: string;
  };
  status: string;
  createdAt: string;
  urgency: string;
  budgetMin?: number;
  budgetMax?: number;
}

export interface AdminQuote {
  id: string;
  requestId: string;
  request: {
    number: number;
    description: string;
    buyer: {
      name: string;
    };
  };
  vendor: {
    legalName: string;
  } | null;
  totalAmount: number;
  status: string;
  validUntil: string;
  createdAt: string;
  isRecommended: boolean;
  rejectionReason: string | null;
}

export interface AdminVendor {
  id: string;
  legalName: string;
  contactName: string;
  categories: string[];
  regions: string[];
  status: string;
  tier: string;
  onTimeRate: number;
  createdAt: string;
}

export interface AdminOrder {
  id: string;
  number: number;
  requestId: string;
  request: {
    number: number;
    deliveryAddress: string;
  };
  buyer: {
    name: string;
  };
  quote: {
    vendorId: string | null;
    deliveryWindowEnd: string | null;
    vendor: {
      legalName: string;
    } | null;
  };
  // Latest payment only
  payments: Array<{ status: PaymentStatus }>;
  totalAmount: number;
  status: keyof typeof OrderStatus;
  createdAt: string;
  // From the buyer, not opened by staff yet
  unreadMessages: number;
}

interface ReportOverview {
  totalGMV: number;
  totalOrders: number;
  activeVendors: number;
  avgResponseTime: string;
  disputeRate: string;
  topBuyers: Array<{
    name: string;
    orders: number;
    gmv: number;
  }>;
  topVendors: Array<{
    name: string;
    orders: number;
    gmv: number;
  }>;
}

export const adminApi = {
  getDashboardStats(): Promise<AdminStats> {
    return apiClient.get('/admin/dashboard/stats');
  },

  getRecentRequests(limit?: number): Promise<AdminRequest[]> {
    return apiClient.get(`/admin/dashboard/recent-requests${limit ? `?limit=${limit}` : ''}`);
  },

  getAllRequests(params?: { status?: string; category?: string }): Promise<AdminRequest[]> {
    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.append('status', params.status);
    if (params?.category) queryParams.append('category', params.category);
    
    return apiClient.get(`/admin/requests?${queryParams.toString()}`);
  },

  updateRequestStatus(requestId: string, status: string): Promise<unknown> {
    return apiClient.patch(`/admin/requests/${requestId}/status`, { status });
  },

  getAllQuotes(params?: { status?: string; vendor?: string }): Promise<AdminQuote[]> {
    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.append('status', params.status);
    if (params?.vendor) queryParams.append('vendor', params.vendor);
    
    return apiClient.get(`/admin/quotes?${queryParams.toString()}`);
  },

  updateQuoteStatus(quoteId: string, status: string): Promise<unknown> {
    return apiClient.patch(`/admin/quotes/${quoteId}/status`, { status });
  },

  getAllVendors(params?: { status?: string; tier?: string; category?: string }): Promise<AdminVendor[]> {
    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.append('status', params.status);
    if (params?.tier) queryParams.append('tier', params.tier);
    if (params?.category) queryParams.append('category', params.category);
    
    return apiClient.get(`/admin/vendors?${queryParams.toString()}`);
  },

  updateVettingStatus(vendorId: string, status: string): Promise<unknown> {
    return apiClient.patch(`/admin/vendors/${vendorId}/status`, { status });
  },

  getAllOrders(params?: { status?: string }): Promise<AdminOrder[]> {
    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.append('status', params.status);
    
    return apiClient.get(`/admin/orders?${queryParams.toString()}`);
  },

  updateOrderStatus(orderId: string, status: string): Promise<unknown> {
    return apiClient.patch(`/admin/orders/${orderId}/status`, { status });
  },

  getReportsOverview(): Promise<ReportOverview> {
    return apiClient.get('/admin/reports/overview');
  },
};