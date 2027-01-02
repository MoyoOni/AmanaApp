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
  changeRequest: string | null;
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

export interface Paged<T> {
  data: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

// A filter left on "all" or empty is not sent
export type ListQuery = Record<string, string | number | boolean>;

export function toQueryString(query: ListQuery) {
  const used = Object.entries(query).filter(([, value]) => value !== 'all' && value !== '' && value !== false);
  return new URLSearchParams(used.map(([name, value]) => [name, String(value)])).toString();
}

export const adminApi = {
  getDashboardStats(): Promise<AdminStats> {
    return apiClient.get('/admin/dashboard/stats');
  },

  getRecentRequests(limit?: number): Promise<AdminRequest[]> {
    return apiClient.get(`/admin/dashboard/recent-requests${limit ? `?limit=${limit}` : ''}`);
  },

  getAllRequests(query: ListQuery): Promise<Paged<AdminRequest>> {
    return apiClient.get(`/admin/requests?${toQueryString(query)}`);
  },

  updateRequestStatus(requestId: string, status: string): Promise<unknown> {
    return apiClient.patch(`/admin/requests/${requestId}/status`, { status });
  },

  getAllQuotes(query: ListQuery): Promise<Paged<AdminQuote>> {
    return apiClient.get(`/admin/quotes?${toQueryString(query)}`);
  },

  updateQuoteStatus(quoteId: string, status: string): Promise<unknown> {
    return apiClient.patch(`/admin/quotes/${quoteId}/status`, { status });
  },

  getAllVendors(query: ListQuery): Promise<Paged<AdminVendor>> {
    return apiClient.get(`/admin/vendors?${toQueryString(query)}`);
  },

  updateVettingStatus(vendorId: string, status: string): Promise<unknown> {
    return apiClient.patch(`/admin/vendors/${vendorId}/status`, { status });
  },

  getAllOrders(query: ListQuery): Promise<Paged<AdminOrder>> {
    return apiClient.get(`/admin/orders?${toQueryString(query)}`);
  },

  // For choosing one order from all of them, where a single page would leave some out
  async getEveryOrder(): Promise<AdminOrder[]> {
    const limit = 100;
    const first = await adminApi.getAllOrders({ page: 1, limit });
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, first.pagination.totalPages - 1) }, (_, index) =>
        adminApi.getAllOrders({ page: index + 2, limit }),
      ),
    );
    return [first, ...rest].flatMap(({ data }) => data);
  },

  updateOrderStatus(orderId: string, status: string): Promise<unknown> {
    return apiClient.patch(`/admin/orders/${orderId}/status`, { status });
  },

  getReportsOverview(): Promise<ReportOverview> {
    return apiClient.get('/admin/reports/overview');
  },
};