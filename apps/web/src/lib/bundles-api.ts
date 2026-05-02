import { apiClient } from './api-client';
import { Bundle, CreateBundleDto, UpdateBundleDto } from '@amana/core';

export const bundlesApi = {
  // Get all bundles
  getBundles(params?: { category?: string; tier?: string; isActive?: boolean }): Promise<Bundle[]> {
    const queryParams = new URLSearchParams();
    if (params?.category) queryParams.append('category', params.category);
    if (params?.tier) queryParams.append('tier', params.tier);
    if (params?.isActive !== undefined) queryParams.append('isActive', params.isActive.toString());
    
    return apiClient.get(`/bundles?${queryParams.toString()}`);
  },

  // Get bundle by ID
  getBundle(id: string): Promise<Bundle> {
    return apiClient.get(`/bundles/${id}`);
  },

  // Get bundles by category
  getBundlesByCategory(category: string): Promise<Bundle[]> {
    return apiClient.get(`/bundles/category/${category}`);
  },

  // Create a new bundle
  createBundle(bundleData: CreateBundleDto): Promise<Bundle> {
    return apiClient.post('/bundles', bundleData);
  },

  // Update a bundle
  updateBundle(id: string, bundleData: UpdateBundleDto): Promise<Bundle> {
    return apiClient.patch(`/bundles/${id}`, bundleData);
  },

  // Delete a bundle (soft delete)
  deleteBundle(id: string): Promise<Bundle> {
    return apiClient.delete(`/bundles/${id}`);
  },
};