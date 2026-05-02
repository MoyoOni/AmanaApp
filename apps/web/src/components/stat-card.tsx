import { Card } from './ui/card';

interface StatCardProps {
  title: string;
  value: string;
  change: string;
  icon?: string;
}

export function StatCard({ title, value, change, icon }: StatCardProps) {
  return (
    <Card className="p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-semibold mt-1">{value}</p>
          <p className="text-xs text-green-500 mt-1">{change}</p>
        </div>
        {icon && <span className="text-3xl">{icon}</span>}
      </div>
    </Card>
  );
}