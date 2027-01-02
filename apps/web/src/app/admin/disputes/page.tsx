'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@amana/ui';
import { disputesApi, type Dispute } from '@/lib/disputes-api';
import { DisputeStatus, DisputeType, DisputeSeverity } from '@amana/core';
import { RequestStatusBadge } from '@/components/ui/status';
import { LoadState } from '@/components/ui/load-state';
import { errorMessage } from '@/lib/api';
import { toast } from 'sonner';
import { readableCode } from '@/lib/status';

export default function AdminDisputesPage() {
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState({
    open: 0,
    underInvestigation: 0,
    resolved: 0,
    closed: 0,
    total: 0,
  });
  
  const [filters, setFilters] = useState({
    status: 'all',
    type: 'all',
    severity: 'all',
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch disputes
        const disputesData = await disputesApi.getDisputes({
          page: currentPage,
          status: filters.status === 'all' ? undefined : filters.status as DisputeStatus,
          type: filters.type === 'all' ? undefined : filters.type as DisputeType,
          severity: filters.severity === 'all' ? undefined : filters.severity as DisputeSeverity,
        });
        
        setDisputes(disputesData.data);
        setTotalPages(disputesData.pagination.totalPages);

        // Fetch stats
        const statsData = await disputesApi.getDisputeStats();
        setStats(statsData);
        setLoadFailed(false);
      } catch {
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [currentPage, filters, attempt]);

  const handleUpdateStatus = async (id: string, newStatus: DisputeStatus, resolution?: string) => {
    if (!window.confirm(`Change this dispute to ${readableCode(newStatus)}?`)) return;

    try {
      let updatedDispute: Dispute;
      
      if (newStatus === DisputeStatus.RESOLVED) {
        updatedDispute = await disputesApi.resolveDispute(id, resolution || 'Resolved by admin');
      } else if (newStatus === DisputeStatus.CLOSED) {
        updatedDispute = await disputesApi.closeDispute(id, resolution || 'Closed by admin');
      } else if (newStatus === DisputeStatus.UNDER_INVESTIGATION) {
        updatedDispute = await disputesApi.investigateDispute(id);
      } else {
        updatedDispute = await disputesApi.updateDispute(id, { status: newStatus });
      }
      
      // Update the local state
      setDisputes(disputes.map(d => 
        d.id === id ? updatedDispute : d
      ));
      
      // Update stats
      const statsData = await disputesApi.getDisputeStats();
      setStats(statsData);
    } catch (error) {
      toast.error(errorMessage(error, 'The dispute could not be changed. Please try again.'));
    }
  };

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  if (loading) {
    return (
      <>
        <div className="flex items-center justify-center h-64">
          <p>Loading disputes...</p>
        </div>
      </>
    );
  }

  if (loadFailed) {
    return <LoadState isLoading={false} what="the disputes" onRetry={() => setAttempt((count) => count + 1)} />;
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Dispute Resolution Center</h1>
        <p className="text-gray-600">Handle disputes between buyers, vendors, and Amana</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
        <Card className="p-4 text-center">
          <h3 className="text-lg font-medium text-gray-900">Total</h3>
          <p className="text-2xl font-bold mt-2">{stats.total}</p>
        </Card>
        
        <Card className="p-4 text-center">
          <h3 className="text-lg font-medium text-gray-900">Open</h3>
          <p className="text-2xl font-bold mt-2 text-yellow-600">{stats.open}</p>
        </Card>
        
        <Card className="p-4 text-center">
          <h3 className="text-lg font-medium text-gray-900">Investigating</h3>
          <p className="text-2xl font-bold mt-2 text-primary">{stats.underInvestigation}</p>
        </Card>
        
        <Card className="p-4 text-center">
          <h3 className="text-lg font-medium text-gray-900">Resolved</h3>
          <p className="text-2xl font-bold mt-2 text-green-600">{stats.resolved}</p>
        </Card>
        
        <Card className="p-4 text-center">
          <h3 className="text-lg font-medium text-gray-900">Closed</h3>
          <p className="text-2xl font-bold mt-2 text-gray-600">{stats.closed}</p>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <h2 className="text-xl font-semibold">Disputes</h2>
          
          <div className="flex flex-wrap gap-3">
            <select aria-label="Filter by status" 
              value={filters.status}
              onChange={(e) => {
                setFilters({...filters, status: e.target.value});
                setCurrentPage(1);
              }}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              {Object.values(DisputeStatus).map(status => (
                <option key={status} value={status}>
                  {readableCode(status)}
                </option>
              ))}
            </select>
            
            <select aria-label="Filter by type" 
              value={filters.type}
              onChange={(e) => {
                setFilters({...filters, type: e.target.value});
                setCurrentPage(1);
              }}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Types</option>
              {Object.values(DisputeType).map(type => (
                <option key={type} value={type}>
                  {readableCode(type)}
                </option>
              ))}
            </select>
            
            <select aria-label="Filter by severity" 
              value={filters.severity}
              onChange={(e) => {
                setFilters({...filters, severity: e.target.value});
                setCurrentPage(1);
              }}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Severities</option>
              {Object.values(DisputeSeverity).map(severity => (
                <option key={severity} value={severity}>
                  {readableCode(severity)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="phone-cards min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Order</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Severity</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Raised By</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {disputes.map((dispute) => (
                <tr key={dispute.id} className="hover:bg-gray-50">
                  <td data-label="ID" className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{dispute.id.substring(0, 8)}...</td>
                  <td data-label="Order" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{dispute.order.id.substring(0, 8)}...</td>
                  <td data-label="Type" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{readableCode(dispute.type)}</td>
                  <td data-label="Severity" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      dispute.severity === 'CRITICAL' ? 'bg-red-100 text-red-800' :
                      dispute.severity === 'MAJOR' ? 'bg-orange-100 text-orange-800' :
                      'bg-yellow-100 text-yellow-800'
                    }`}>
                      {readableCode(dispute.severity)}
                    </span>
                  </td>
                  <td data-label="Raised By" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{dispute.raisedBy.name}</td>
                  <td data-label="Status" className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={dispute.status} />
                  </td>
                  <td data-label="Actions" className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex flex-col space-y-2">
                      <select aria-label="Change status"
                        value={dispute.status}
                        onChange={(e) => handleUpdateStatus(dispute.id, e.target.value as DisputeStatus)}
                        className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                      >
                        {Object.values(DisputeStatus).map(status => (
                          <option key={status} value={status}>
                            {readableCode(status)}
                          </option>
                        ))}
                      </select>
                      
                    </div>
                  </td>
                </tr>
              ))}
              {disputes.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-4 text-center text-sm text-gray-500">
                    No disputes found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination */}
        <div className="flex items-center justify-between mt-6">
          <div className="text-sm text-gray-700">
            Showing {(currentPage - 1) * 10 + 1} to {Math.min(currentPage * 10, stats.total)} of {stats.total} disputes
          </div>
          <div className="flex space-x-2">
            <Button 
              variant="secondary" 
              size="sm"
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
            >
              Previous
            </Button>
            
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
              <Button
                key={page}
                variant={currentPage === page ? "primary" : "secondary"}
                size="sm"
                onClick={() => handlePageChange(page)}
              >
                {page}
              </Button>
            ))}
            
            <Button 
              variant="secondary" 
              size="sm"
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>
    </>
  );
}