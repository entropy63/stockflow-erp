// Client-side mirror of the backend's domain/pricing.ts, used only to preview
// line and document totals as the user types. The server recomputes everything
// authoritatively on submit, so small float differences here don't matter.

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export interface LineParts {
  subtotal: number;
  tax: number;
  total: number;
}

export function computeLine(
  quantity: number,
  price: number,
  discountPct = 0,
  taxRate = 0,
): LineParts {
  const gross = quantity * price;
  const subtotal = round2((gross * (100 - discountPct)) / 100);
  const tax = round2((subtotal * taxRate) / 100);
  return { subtotal, tax, total: round2(subtotal + tax) };
}

export function sumParts(parts: LineParts[]): LineParts {
  const subtotal = round2(parts.reduce((a, p) => a + p.subtotal, 0));
  const tax = round2(parts.reduce((a, p) => a + p.tax, 0));
  return { subtotal, tax, total: round2(subtotal + tax) };
}
