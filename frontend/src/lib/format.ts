// Display helpers. All money/quantity values arrive as Decimal strings; we only
// coerce to Number at the edge, for formatting.

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const number3 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 });
const number0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export function money(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  return currency.format(Number(value));
}

export function qty(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  return number3.format(Number(value));
}

export function count(value: number): string {
  return number0.format(value);
}

export function date(value: string | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function dateTime(value: string | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Turns SNAKE_CASE enum values into "Snake case" for display.
export function humanize(value: string): string {
  const s = value.replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Maps a status/enum to a badge tone (see .badge--* in index.css).
export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

const STATUS_TONE: Record<string, BadgeTone> = {
  // Purchase orders
  DRAFT: 'neutral',
  SUBMITTED: 'info',
  APPROVED: 'info',
  PARTIALLY_RECEIVED: 'warning',
  RECEIVED: 'success',
  // Sales orders
  CONFIRMED: 'info',
  PARTIALLY_SHIPPED: 'warning',
  SHIPPED: 'success',
  INVOICED: 'success',
  // Shared
  CLOSED: 'neutral',
  CANCELLED: 'danger',
  // Invoices
  ISSUED: 'info',
  PAID: 'success',
  VOID: 'danger',
};

export function statusTone(status: string): BadgeTone {
  return STATUS_TONE[status] ?? 'neutral';
}
