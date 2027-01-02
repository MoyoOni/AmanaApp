'use client';

import { useState, useEffect } from 'react';
import { PaymentStatus } from '@amana/core';
import { BankChanges } from '@/components/finance/bank-changes';
import { PaymentRefunds } from '@/components/finance/payment-refunds';
import { PayoutsDue } from '@/components/finance/payouts-due';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { RequestStatusBadge } from '@/components/ui/status';
import { financeApi, type EscrowTotal, type Payment } from '@/lib/finance-api';
import { LoadState } from '@/components/ui/load-state';
import { readableCode, formatDate, orderRef } from '@/lib/status';

const formatAmount = (amount: number, currency: string) =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);

export default function AdminFinancePage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [totals, setTotals] = useState<EscrowTotal[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [orderFilter, setOrderFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [paymentsData, totalsData] = await Promise.all([
          financeApi.getRecentPayments({ status: statusFilter === 'all' ? undefined : statusFilter, order: orderFilter }),
          financeApi.getEscrowTotals(),
        ]);
        setPayments(paymentsData);
        setTotals(totalsData);
        setLoadFailed(false);
      } catch (error) {
        console.error('Error fetching finance data:', error);
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [statusFilter, orderFilter, attempt]);

  const reload = () => setAttempt((count) => count + 1);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p>Loading finance data...</p>
      </div>
    );
  }

  // Zeros or old figures would look like real balances
  if (loadFailed) {
    return <LoadState isLoading={false} what="the finance figures" onRetry={reload} />;
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-4xl font-extrabold leading-none">Finance & Escrow</h1>
        <p className="mt-2 text-gray-600">Pay vendors, refund buyers, and view payments and escrow totals</p>
      </div>

      <BankChanges />

      <PayoutsDue onReleased={reload} />

      <h2 className="text-2xl font-bold mb-4">Escrow payments by status</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {Object.values(PaymentStatus).map((status) => {
          const matching = totals.filter((total) => total.status === status);
          const count = matching.reduce((sum, total) => sum + total.count, 0);
          return (
            <Card key={status} className="p-6">
              <h3 className="text-sm font-medium text-gray-500">{readableCode(status)}</h3>
              {matching.length === 0 && <p className="text-2xl font-bold mt-2">{formatAmount(0, 'NGN')}</p>}
              {matching.map((total) => (
                <p key={total.currency} className="text-2xl font-bold mt-2">
                  {formatAmount(total.amount, total.currency)}
                </p>
              ))}
              <p className="text-xs text-gray-500 mt-1">{count} {status === PaymentStatus.REFUNDED ? 'paid back in full' : 'payments'}</p>
            </Card>
          );
        })}
      </div>

      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <h2 className="mr-auto text-2xl font-bold">Latest 50 Payments</h2>
          <div className="w-44">
            <Input
              type="search"
              inputMode="numeric"
              aria-label="Find an order number"
              placeholder="Order AM-"
              value={orderFilter}
              onChange={(e) => setOrderFilter(e.target.value.replace(/\D/g, '').slice(0, 9))}
            />
          </div>
          <select aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-2 text-sm"
          >
            <option value="all">All Statuses</option>
            {Object.values(PaymentStatus).map((status) => (
              <option key={status} value={status}>
                {readableCode(status)}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="phone-cards min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Order</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Gateway</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Refunds</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {payments.map((payment) => (
                <tr key={payment.id} className="hover:bg-gray-50">
                  <td data-label="Order" className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{orderRef(payment.order)}</td>
                  <td data-label="Amount" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{formatAmount(payment.amount, payment.currency)}</td>
                  <td data-label="Gateway" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{readableCode(payment.gateway)}</td>
                  <td data-label="Type" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{readableCode(payment.type)}</td>
                  <td data-label="Status" className="px-6 py-4 whitespace-nowrap">
                    <RequestStatusBadge status={payment.status} />
                  </td>
                  <td data-label="Date" className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {formatDate(payment.createdAt)}
                  </td>
                  <td data-label="Refunds" className="px-6 py-4 text-sm">
                    <PaymentRefunds payment={payment} onDone={reload} />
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
    </>
  );
}
