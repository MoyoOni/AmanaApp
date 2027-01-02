import { Button } from '@amana/ui';

import type { Paged } from '@/lib/admin-api';

interface PagerProps {
  pagination?: Paged<unknown>['pagination'];
  onPageChange: (page: number) => void;
}

export function Pager({ pagination, onPageChange }: PagerProps) {
  if (!pagination || pagination.total === 0) return null;
  const { page, limit, total, totalPages } = pagination;

  return (
    <nav aria-label="Pages" className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <p role="status" className="text-sm text-gray-700">
        Showing {(page - 1) * limit + 1} to {Math.min(page * limit, total)} of {total}
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" className="min-h-11" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
            Previous
          </Button>
          <span className="text-sm text-gray-700">
            Page {page} of {totalPages}
          </span>
          <Button variant="secondary" size="sm" className="min-h-11" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages}>
            Next
          </Button>
        </div>
      )}
    </nav>
  );
}
