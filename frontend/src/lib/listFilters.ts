import type { Query } from './api';

export interface ListFilterValues {
  search: string;
  status: string;
  from: string;
  to: string;
}

export const EMPTY_FILTERS: ListFilterValues = { search: '', status: '', from: '', to: '' };

export function filtersToQuery(f: ListFilterValues): Query {
  return { search: f.search || undefined, status: f.status || undefined, from: f.from || undefined, to: f.to || undefined };
}

export function hasFilters(f: ListFilterValues) {
  return Boolean(f.search || f.status || f.from || f.to);
}
