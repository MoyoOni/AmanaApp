import { apiClient } from './api-client';

interface DashboardStats {
  total: {
    requests: number;
    quotes: number;
    orders: number;
    payments: number;
    vendors: number;
    buyers: number;
  };
  recent: {
    requests: number;
    orders: number;
    payments: number;
  };
  breakdowns: {
    requests: Array<{ status: string; _count: number }>;
    quotes: Array<{ status: string; _count: number }>;
    orders: Array<{ status: string; _count: number }>;
    vendors: Array<{ status: string; _count: number }>;
  };
}

interface RequestReportItem {
  id: string;
  buyerId: string;
  category: string;
  subCategory?: string;
  description: string;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryLga: string;
  budgetMin?: number;
  budgetMax?: number;
  urgency: string;
  status: string;
  internalNotes?: string;
  createdAt: string;
  updatedAt: string;
  buyer: {
    id: string;
    name: string;
    email: string;
  };
}

interface OrderReportItem {
  id: string;
  requestId: string;
  quoteId: string;
  buyerId: string;
  vendorId: string;
  status: string;
  totalAmount: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
  request: {
    id: string;
    category: string;
    description: string;
  };
  quote: {
    id: string;
    totalAmount: number;
  };
  buyer: {
    id: string;
    name: string;
  };
  vendor: {
    id: string;
    legalName: string;
  };
}

interface RevenueReport {
  totalRevenue: number;
  dailyRevenue: Record<string, number>;
  payments: Array<any>;
  count: number;
}

interface VendorPerformance {
  id: string;
  legalName: string;
  contactName: string;
  status: string;
  totalOrders: number;
  totalRevenue: number;
  totalQuotes: number;
  quoteConversionRate: number;
}

interface DisputeReportItem {
  id: string;
  orderId: string;
  raisedById: string;
  type: string;
  severity: string;
  status: string;
  description: string;
  resolution?: string;
  resolvedAt?: string;
  resolvedById?: string;
  createdAt: string;
  updatedAt: string;
  order: {
    id: string;
    requestId: string;
    totalAmount: number;
    status: string;
    buyer: {
      id: string;
      name: string;
    };
    vendor: {
      id: string;
      legalName: string;
    };
  };
  raisedBy: {
    id: string;
    name: string;
  };
}

interface CategoryReportItem {
  category: string;
  count: number;
}

export const reportsApi = {
  // Get dashboard statistics
  getDashboardStats(): Promise<DashboardStats> {
    return apiClient.get('/reports/dashboard');
  },

  // Get requests report
  getRequestsReport(params?: { fromDate?: string; toDate?: string }): Promise<RequestReportItem[]> {
    const queryParams = new URLSearchParams();
    if (params?.fromDate) queryParams.append('fromDate', params.fromDate);
    if (params?.toDate) queryParams.append('toDate', params.toDate);
    
    return apiClient.get(`/reports/requests?${queryParams.toString()}`);
  },

  // Get orders report
  getOrdersReport(params?: { fromDate?: string; toDate?: string }): Promise<{
    orders: OrderReportItem[];
    totalValue: number;
    count: number;
  }> {
    const queryParams = new URLSearchParams();
    if (params?.fromDate) queryParams.append('fromDate', params.fromDate);
    if (params?.toDate) queryParams.append('toDate', params.toDate);
    
    return apiClient.get(`/reports/orders?${queryParams.toString()}`);
  },

  // Get revenue report
  getRevenueReport(params?: { fromDate?: string; toDate?: string }): Promise<RevenueReport> {
    const queryParams = new URLSearchParams();
    if (params?.fromDate) queryParams.append('fromDate', params.fromDate);
    if (params?.toDate) queryParams.append('toDate', params.toDate);
    
    return apiClient.get(`/reports/revenue?${queryParams.toString()}`);
  },

  // Get vendor performance report
  getVendorPerformanceReport(params?: { fromDate?: string; toDate?: string }): Promise<VendorPerformance[]> {
    const queryParams = new URLSearchParams();
    if (params?.fromDate) queryParams.append('fromDate', params.fromDate);
    if (params?.toDate) queryParams.append('toDate', params.toDate);
    
    return apiClient.get(`/reports/vendor-performance?${queryParams.toString()}`);
  },

  // Get dispute report
  getDisputeReport(params?: { fromDate?: string; toDate?: string }): Promise<{
    disputes: DisputeReportItem[];
    byStatus: Record<string, number>;
    byType: Record<string, number>;
    count: number;
  }> {
    const queryParams = new URLSearchParams();
    if (params?.fromDate) queryParams.append('fromDate', params.fromDate);
    if (params?.toDate) queryParams.append('toDate', params.toDate);
    
    return apiClient.get(`/reports/disputes?${queryParams.toString()}`);
  },

  // Get top categories report
  getTopCategoriesReport(params?: { fromDate?: string; toDate?: string }): Promise<CategoryReportItem[]> {
    const queryParams = new URLSearchParams();
    if (params?.fromDate) queryParams.append('fromDate', params.fromDate);
    if (params?.toDate) queryParams.append('toDate', params.toDate);
    
    return apiClient.get(`/reports/top-categories?${queryParams.toString()}`);
  },
};