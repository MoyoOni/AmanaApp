import { Button } from '@amana/ui';

import { Card } from './card';
import { Spinner } from './spinner';

interface LoadStateProps {
  isLoading: boolean;
  // What could not be loaded, such as "your orders"
  what: string;
  onRetry: () => void;
}

export function LoadState({ isLoading, what, onRetry }: LoadStateProps) {
  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Spinner />
      </div>
    );
  }
  return (
    <Card className="p-6 text-center">
      <p className="text-red-600 mb-4">We could not load {what}. Please check your connection and try again.</p>
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </Card>
  );
}
