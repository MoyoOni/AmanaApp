import { BuyerPage } from '@/components/layout/buyer-page';
import { UpdatesList } from '@/components/updates/updates-list';

export default function BuyerUpdatesPage() {
  return (
    <BuyerPage title="Updates">
      <UpdatesList />
    </BuyerPage>
  );
}
