'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { AdminLayout } from '../layout';
import { Button } from '@amana/ui';
import { financeApi } from '@/lib/finance-api';
import { RequestStatusBadge } from '@/components/ui/status';

interface Payment {
  id: string;
  orderId: string;
  amount: number;
  currency: string;
  status: string;
  gateway: string;
  type: string;
  description?: string;
  gatewayMetadata?: any;
  createdAt: string;
  updatedAt: string;
}

interface FinancialReport {
  totalProcessed: number;
  totalInEscrow: number;
  totalSettled: number;
  totalRefunded: number;
  netPosition: number;
}

export default function AdminFinancePage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [escrowBalance, setEscrowBalance] = useState<number>(0);
  const [financialReport, setFinancialReport] = useState<FinancialReport | null>(null);
  const [selectedAction, setSelectedAction] = useState<string>('view');
  const [actionData, setActionData] = useState({
    orderId: '',
    paymentId: '',
    reason: '',
    amount: 0,
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch all payments
        const paymentsData = await financeApi.getOrderPayments('');
        setPayments(paymentsData);

        // Fetch escrow balance
        const balance = await financeApi.getEscrowBalance();
        setEscrowBalance(balance);

        // Fetch financial report
        const report = await financeApi.getFinancialReport();
        setFinancialReport(report);
      } catch (error) {
        console.error('Error fetching finance data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleAction = async () => {
    try {
      switch (selectedAction) {
        case 'release-escrow':
          if (actionData.orderId) {
            await financeApi.releaseEscrow(actionData.orderId);
            alert(`Escrow released for order ${actionData.orderId}`);
          }
          break;
        case 'settle-escrow':
          if (actionData.orderId) {
            await financeApi.settleEscrow(actionData.orderId);
            alert(`Escrow settled for order ${actionData.orderId}`);
          }
          break;
        case 'refund':
          if (actionData.paymentId) {
            await financeApi.refundPayment(actionData.paymentId, actionData.reason);
            alert(`Payment ${actionData.paymentId} refunded`);
          }
          break;
        default:
          break;
      }

      // Refresh data
      const paymentsData = await financeApi.getOrderPayments('');
      setPayments(paymentsData);

      const balance = await financeApi.getEscrowBalance();
      setEscrowBalance(balance);

      const report = await financeApi.getFinancialReport();
      setFinancialReport(report);
    } catch (error) {
      console.error('Error performing action:', error);
      alert(`Error: ${error.message || 'An error occurred'}`);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setActionData(prev => ({ ...prev, [name]: value }));
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <p>Loading finance data...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Finance & Escrow Management</h1>
        <p className="text-gray-600">Manage escrow accounts, payments, and settlements</p>
      </div>

      {/* Financial Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Card className="p-6">
          <h3 className="text-lg font-medium text-gray-900">Total Processed</h3>
          <p className="text-2xl font-bold mt-2">₦{financialReport?.totalProcessed.toLocaleString() || '0'}</p>
        </Card>
        
        <Card className="p-6">
          <h3 className="text-lg font-medium text-gray-900">In Escrow</h3>
          <p className="text-2xl font-bold mt-2">₦{financialReport?.totalInEscrow.toLocaleString() || '0'}</p>
        </Card>
        
        <Card className="p-6">
          <h3 className="text-lg font-medium text-gray-900">Settled</h3>
          <p className="text-2xl font-bold mt-2">₦{financialReport?.totalSettled.toLocaleString() || '0'}</p>
        </Card>
        
        <Card className="p-6">
          <h3 className="text-lg font-medium text-gray-900">Net Position</h3>
          <p className="text-2xl font-bold mt-2">₦{financialReport?.netPosition.toLocaleString() || '0'}</p>
        </Card>
      </div>

      {/* Action Panel */}
      <Card className="p-6 mb-8">
        <h2 className="text-xl font-semibold mb-4">Finance Actions</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Select Action</label>
            <select
              value={selectedAction}
              onChange={(e) => setSelectedAction(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value="view">View Payments</option>
              <option value="release-escrow">Release Escrow</option>
              <option value="settle-escrow">Settle Escrow</option>
              <option value="refund">Refund Payment</option>
            </select>
          </div>
          
          {selectedAction === 'release-escrow' || selectedAction === 'settle-escrow' ? (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Order ID</label>
              <input
                type="text"
                name="orderId"
                value={actionData.orderId}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                placeholder="Enter order ID"
              />
            </div>
          ) : null}
          
          {selectedAction === 'refund' ? (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Payment ID</label>
                <input
                  type="text"
                  name="paymentId"
                  value={actionData.paymentId}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  placeholder="Enter payment ID"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                <input
                  type="text"
                  name="reason"
                  value={actionData.reason}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  placeholder="Refund reason"
                />
              </div>
            </>
          ) : null}
        </div>
        
        <div className="mt-4">
          <Button 
            variant="primary" 
            onClick={handleAction}
            disabled={!actionData.orderId && !actionData.paymentId}
          >
            Execute Action
          </Button>
        </div>
      </Card>

      {/* Payments Table */}
      <Card className="p-6">
        <h2 className="text-xl font-semibold mb-4">Recent Payments</h2>
        
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Order</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Gateway</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {payments.map((payment) => (
                <tr key={payment.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{payment.id.substring(0, 8)}...</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{payment.orderId.substring(0, 8)}...</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">₦{payment.amount.toLocaleString()}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{payment.gateway}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{payment.type}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={payment.status.toLowerCase()} />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(payment.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
              {payments.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-4 text-center text-sm text-gray-500">
                    No payments found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </AdminLayout>
  );
}