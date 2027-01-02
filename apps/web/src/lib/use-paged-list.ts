import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import type { ListQuery, Paged } from './admin-api';

export function usePagedList<T, F extends ListQuery>(name: string, load: (query: ListQuery) => Promise<Paged<T>>, initialFilters: F) {
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['admin', name, filters, page],
    queryFn: () => load({ ...filters, page }),
    // The current rows stay on screen while the next page loads
    placeholderData: keepPreviousData,
  });
  const totalPages = data?.pagination.totalPages;

  // A change of status can take the last row off the last page
  useEffect(() => {
    if (totalPages !== undefined && page > Math.max(1, totalPages)) setPage(Math.max(1, totalPages));
  }, [page, totalPages]);

  return {
    rows: data?.data ?? [],
    filters,
    setFilters: (next: F) => {
      setFilters(next);
      setPage(1);
    },
    refresh: refetch,
    isLoading: isPending,
    loadFailed: isError && !data,
    pager: { pagination: data?.pagination, onPageChange: setPage },
  };
}
