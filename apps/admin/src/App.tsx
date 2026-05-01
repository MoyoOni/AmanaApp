import { Routes, Route, Navigate } from 'react-router-dom';

function Dashboard() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-1" style={{ color: '#0F4C75' }}>
        Amana Command Center
      </h1>
      <p className="text-gray-500">Admin dashboard — coming soon.</p>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
