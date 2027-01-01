import { apiClient } from './api-client';

interface AdminStats {
  totalRequests: number;
  pendingQuotes: number;
  activeVendors: number;
  recentOrders: number;
}

interface AdminRequest {
  id: string;
  title: string;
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

interface AdminQuote {
  id: string;
  requestId: string;
  vendor: {
    name: string;
  };
  buyer: {
    name: string;
  };
  totalAmount: number;
  status: string;
  validUntil: string;
  deliveryWindowStart?: string;
  deliveryWindowEnd?: string;
  createdAt: string;
  isRecommended: boolean;
}

interface AdminVendor {
  id: string;
  name: string;
  legalName: string;
  cacNumber: string;
  tin: string;
  contactPerson: string;
  phone: string;
  email: string;
  categories: string[];
  regions: string[];
  vettingStatus: string;
  tier: string;
  performanceScore: number;
  createdAt: string;
  bankDetails: string;
}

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

  getAllVendors(params?: { vettingStatus?: string; tier?: string; category?: string }): Promise<AdminVendor[]> {
    const queryParams = new URLSearchParams();
    if (params?.vettingStatus) queryParams.append('vettingStatus', params.vettingStatus);
    if (params?.tier) queryParams.append('tier', params.tier);
    if (params?.category) queryParams.append('category', params.category);
    
    return apiClient.get(`/admin/vendors?${queryParams.toString()}`);
  },

  updateVettingStatus(vendorId: string, status: string): Promise<unknown> {
    return apiClient.patch(`/admin/vendors/${vendorId}/status`, { status });
  },

  getAllOrders(params?: { status?: string; escrowStatus?: string }): Promise<AdminOrder[]> {
    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.append('status', params.status);
    if (params?.escrowStatus) queryParams.append('escrowStatus', params.escrowStatus);
    
    return apiClient.get(`/admin/orders?${queryParams.toString()}`);
  },

  updateOrderStatus(orderId: string, status: string): Promise<unknown> {
    return apiClient.patch(`/admin/orders/${orderId}/status`, { status });
  },

  getReportsOverview(): Promise<ReportOverview> {
    return apiClient.get('/admin/reports/overview');
  },
};