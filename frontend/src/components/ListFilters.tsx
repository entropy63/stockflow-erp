import { useEffect, useState } from 'react';
import { Input, Select } from './form';
import { Button } from './ui';
import { humanize } from '../lib/format';
import { EMPTY_FILTERS, hasFilters, type ListFilterValues } from '../lib/listFilters';

// Search + status + date-range bar shared by the order and invoice lists.
// The search box is debounced so typing doesn't fire a request per keystroke.
export function ListFilters({
  value,
  onChange,
  statuses,
  searchPlaceholder,
}: {
  value: ListFilterValues;
  onChange: (next: ListFilterValues) => void;
  statuses: string[];
  searchPlaceholder: string;
}) {
  const [search, setSearch] = useState(value.search);

  useEffect(() => {
    if (search === value.search) return;
    const t = setTimeout(() => onChange({ ...value, search }), 300);
    return () => clearTimeout(t);
  }, [search, value, onChange]);

  return (
    <div className="filter-bar">
      <Input
        type="search"
        placeholder={searchPlaceholder}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Search"
      />
      <Select
        value={value.status}
        onChange={(e) => onChange({ ...value, status: e.target.value })}
        placeholder="All statuses"
        options={statuses.map((s) => ({ value: s, label: humanize(s) }))}
        aria-label="Status"
      />
      <label className="filter-date">
        <span className="muted">From</span>
        <Input type="date" value={value.from} max={value.to || undefined} onChange={(e) => onChange({ ...value, from: e.target.value })} />
      </label>
      <label className="filter-date">
        <span className="muted">To</span>
        <Input type="date" value={value.to} min={value.from || undefined} onChange={(e) => onChange({ ...value, to: e.target.value })} />
      </label>
      {hasFilters(value) && (
        <Button
          variant="ghost"
          onClick={() => {
            setSearch('');
            onChange(EMPTY_FILTERS);
          }}
        >
          Clear
        </Button>
      )}
    </div>
  );
}
