import React, { useState, useEffect } from 'react';

// In reality, this would hit /api/v1/reports/dashboard
const fetchDashboardMetrics = async () => {
  return {
    slaBreaches: 3,
    pendingRequests: 12,
    activeDisputes: 1,
    pendingSettlements: 5,
  };
};

export default function Dashboard() {
  const [metrics, setMetrics] = useState({
    slaBreaches: 0,
    pendingRequests: 0,
    activeDisputes: 0,
    pendingSettlements: 0,
  });

  useEffect(() => {
    fetchDashboardMetrics().then(setMetrics);
  }, []);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Ops Command Center</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {/* O2: Highlight SLA breaches to ensure the 24h quote rule is met */}
        <div className={`p-6 rounded-lg shadow-sm border-l-4 ${metrics.slaBreaches > 0 ? 'bg-red-50 border-red-500' : 'bg-white border-green-500'}`}>
          <h3 className="text-sm font-medium text-gray-500 mb-1">SLA Breaches (&gt;24h No Quote)</h3>
          <p className={`text-3xl font-bold ${metrics.slaBreaches > 0 ? 'text-red-600' : 'text-gray-900'}`}>
            {metrics.slaBreaches}
          </p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border-l-4 border-blue-500">
          <h3 className="text-sm font-medium text-gray-500 mb-1">New Requests (To Normalize)</h3>
          <p className="text-3xl font-bold text-gray-900">{metrics.pendingRequests}</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border-l-4 border-yellow-500">
          <h3 className="text-sm font-medium text-gray-500 mb-1">Active Disputes</h3>
          <p className="text-3xl font-bold text-gray-900">{metrics.activeDisputes}</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border-l-4 border-purple-500">
          <h3 className="text-sm font-medium text-gray-500 mb-1">Pending Settlements</h3>
          <p className="text-3xl font-bold text-gray-900">{metrics.pendingSettlements}</p>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm p-6">
        <h2 className="text-xl font-bold mb-4">Ops SLAs & Quick Reference</h2>
        <ul className="space-y-3 text-gray-700">
          <li className="flex items-start">
            <span className="text-green-500 mr-2">✓</span>
            <strong>Triage (4h):</strong> All new requests must be categorized and assigned within 4 business hours.
          </li>
          <li className="flex items-start">
            <span className="text-green-500 mr-2">✓</span>
            <strong>Quote (24h):</strong> A curated quote must be presented to the buyer within 24 hours of request normalization.
          </li>
          <li className="flex items-start">
            <span className="text-green-500 mr-2">✓</span>
            <strong>Disputes (72h):</strong> All active disputes must be investigated and resolved within 3 business days.
          </li>
        </ul>
      </div>
    </div>
  );
}