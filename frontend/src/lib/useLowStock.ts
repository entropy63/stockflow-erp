import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { LowStockItem } from '../types';

// Products at or below their reorder point. Shared by the sidebar badge and the
// dashboard alert; refreshed every minute so new shortfalls show up on their own.
export function useLowStock(enabled = true) {
  return useQuery({
    queryKey: ['low-stock'],
    queryFn: () => api.get<{ items: LowStockItem[] }>('/reports/low-stock'),
    enabled,
    refetchInterval: 60_000,
  });
}
