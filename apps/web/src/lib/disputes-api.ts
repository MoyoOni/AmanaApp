import { apiClient } from './api-client';
import { DisputeStatus, DisputeType, DisputeSeverity } from '@amana/core';

export interface Dispute {
  id: string;
  orderId: string;
  raisedById: string;
  type: DisputeType;
  severity: DisputeSeverity;
  status: DisputeStatus;
  description: string;
  resolution?: string;
  resolvedAt?: string;
  resolvedById?: string;
  createdAt: string;
  updatedAt: string;
  order: {
    id: string;
    number: number;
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
  resolvedBy?: {
    id: string;
    name: string;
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

interface CreateDisputeDto {
  orderId: string;
  type: DisputeType;
  severity: DisputeSeverity;
  description: string;
  evidenceUrls?: string[];
}

interface UpdateDisputeDto {
  status?: DisputeStatus;
  resolution?: string;
}

interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const disputesApi = {
  // Create a new dispute
  createDispute(disputeData: CreateDisputeDto): Promise<Dispute> {
    return apiClient.post('/disputes', disputeData);
  },

  // Get all disputes with optional filters
  getDisputes(params?: {
    status?: DisputeStatus;
    type?: DisputeType;
    severity?: DisputeSeverity;
    orderId?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<Dispute>> {
    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.append('status', params.status);
    if (params?.type) queryParams.append('type', params.type);
    if (params?.severity) queryParams.append('severity', params.severity);
    if (params?.orderId) queryParams.append('orderId', params.orderId);
    if (params?.page) queryParams.append('page', params.page.toString());
    if (params?.limit) queryParams.append('limit', params.limit.toString());

    return apiClient.get(`/disputes?${queryParams.toString()}`);
  },

  // Get a specific dispute by ID
  getDispute(id: string): Promise<Dispute> {
    return apiClient.get(`/disputes/${id}`);
  },

  // Update a dispute
  updateDispute(id: string, disputeData: UpdateDisputeDto): Promise<Dispute> {
    return apiClient.patch(`/disputes/${id}`, disputeData);
  },

  // Mark a dispute as under investigation
  investigateDispute(id: string): Promise<Dispute> {
    return apiClient.post(`/disputes/${id}/investigate`);
  },

  // Resolve a dispute
  resolveDispute(id: string, resolution: string): Promise<Dispute> {
    return apiClient.post(`/disputes/${id}/resolve`, { resolution });
  },

  // Close a dispute
  closeDispute(id: string, resolution: string): Promise<Dispute> {
    return apiClient.post(`/disputes/${id}/close`, { resolution });
  },

  // Get dispute statistics
  getDisputeStats(): Promise<{
    open: number;
    underInvestigation: number;
    resolved: number;
    closed: number;
    total: number;
  }> {
    return apiClient.get('/disputes/stats');
  },

  // Get dispute analytics
  getDisputeAnalytics(): Promise<{
    byType: Array<{ type: string; _count: number }>;
    bySeverity: Array<{ severity: string; _count: number }>;
    avgResolutionTimeHours: number;
  }> {
    return apiClient.get('/disputes/analytics');
  },
};