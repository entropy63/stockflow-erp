import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, type Query } from './api';
import { useToast } from '../components/Toast';
import type { Paginated } from '../types';

// --- Queries -------------------------------------------------------------

// Paginated list. queryKey includes the params so changing page/search/filter
// refetches automatically.
export function useList<T>(key: string, endpoint: string, query?: Query) {
  return useQuery({
    queryKey: [key, query ?? {}],
    queryFn: () => api.get<Paginated<T>>(endpoint, query),
  });
}

// Single resource. The response envelope wraps the item under `field`
// (e.g. { product: {...} }); pass that field name.
export function useOne<T>(key: string, endpoint: string, field: string, enabled = true) {
  return useQuery({
    queryKey: [key, endpoint],
    queryFn: async () => {
      const res = await api.get<Record<string, T>>(endpoint);
      return res[field];
    },
    enabled,
  });
}

// Fetches up to `pageSize` rows for populating <select> dropdowns.
export function useOptions<T>(key: string, endpoint: string, pageSize = 100) {
  return useQuery({
    queryKey: [key, 'options'],
    queryFn: () => api.get<Paginated<T>>(endpoint, { pageSize }),
    staleTime: 60_000,
  });
}

// --- Mutations -----------------------------------------------------------

export function errorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Unexpected error';
}

// Generic action mutation with toast + cache invalidation. Returns the raw
// mutation so callers can await mutateAsync and close modals on success.
export function useAction<TVars = void, TData = unknown>(
  fn: (vars: TVars) => Promise<TData>,
  opts: { invalidate?: string[]; success?: string } = {},
) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const key of opts.invalidate ?? []) {
        qc.invalidateQueries({ queryKey: [key] });
      }
      if (opts.success) toast.success(opts.success);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
}
