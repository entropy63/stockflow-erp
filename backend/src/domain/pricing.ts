import { Prisma } from '@prisma/client';

// Per-line pricing used by both purchasing and sales:
//   subtotal = qty × unitPrice × (1 − discountPct/100)
//   tax      = subtotal × taxRate/100
//   total    = subtotal + tax
// Money is rounded to 2 dp; quantities keep 3 dp. Everything is Decimal — no
// floats ever touch money.

export interface LineInput {
  quantity: Prisma.Decimal | number | string;
  unitPrice: Prisma.Decimal | number | string; // unitCost on the purchasing side
  discountPct?: Prisma.Decimal | number | string;
  taxRate?: Prisma.Decimal | number | string;
}

export interface LineTotals {
  lineSubtotal: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
}

const HUNDRED = new Prisma.Decimal(100);
const money = (d: Prisma.Decimal) => d.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

export function computeLineTotals(line: LineInput): LineTotals {
  const qty = new Prisma.Decimal(line.quantity);
  const price = new Prisma.Decimal(line.unitPrice);
  const discountPct = new Prisma.Decimal(line.discountPct ?? 0);
  const taxRate = new Prisma.Decimal(line.taxRate ?? 0);

  const gross = qty.times(price);
  const discountFactor = HUNDRED.minus(discountPct).dividedBy(HUNDRED);
  const lineSubtotal = money(gross.times(discountFactor));
  const taxAmount = money(lineSubtotal.times(taxRate).dividedBy(HUNDRED));
  const lineTotal = money(lineSubtotal.plus(taxAmount));

  return { lineSubtotal, taxAmount, lineTotal };
}

export interface DocTotals {
  subtotal: Prisma.Decimal;
  taxTotal: Prisma.Decimal;
  total: Prisma.Decimal;
}

// Roll a set of computed lines up into document-level totals.
export function sumLineTotals(lines: LineTotals[]): DocTotals {
  const zero = new Prisma.Decimal(0);
  const subtotal = lines.reduce((acc, l) => acc.plus(l.lineSubtotal), zero);
  const taxTotal = lines.reduce((acc, l) => acc.plus(l.taxAmount), zero);
  return { subtotal: money(subtotal), taxTotal: money(taxTotal), total: money(subtotal.plus(taxTotal)) };
}
