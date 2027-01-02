import { Header } from '@/components/layout/header';
import { UpdatesList } from '@/components/updates/updates-list';

export default function VendorUpdatesPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Header title="Updates" />
      <UpdatesList />
    </div>
  );
}
