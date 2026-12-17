import { Prisma, PurchaseOrderStatus, SalesOrderStatus, InvoiceStatus } from '@prisma/client';
import { prisma } from '../../db';

// Raw rows come back with numeric columns as strings; callers coerce to Number.
interface LowStockRow {
  id: string;
  sku: string;
  name: string;
  reorderPoint: string;
  onHand: string;
}

interface ValuationRow {
  id: string;
  sku: string;
  name: string;
  costPrice: string;
  onHand: string;
  value: string;
}

// Products whose total on-hand across all warehouses has fallen to or below
// their reorder point. Needs a HAVING comparison between an aggregate and a
// column, which Prisma's query builder can't express — hence raw SQL.
export function lowStock() {
  return prisma.$queryRaw<LowStockRow[]>`
    SELECT p.id,
           p.sku,
           p.name,
           p."reorderPoint"                       AS "reorderPoint",
           COALESCE(SUM(b.quantity), 0)           AS "onHand"
    FROM products p
    LEFT JOIN inventory_balances b ON b."productId" = p.id
    WHERE p."isActive" = true
    GROUP BY p.id
    HAVING p."reorderPoint" > 0
       AND COALESCE(SUM(b.quantity), 0) <= p."reorderPoint"
    ORDER BY p.name ASC
  `;
}

export function valuation() {
  return prisma.$queryRaw<ValuationRow[]>`
    SELECT p.id,
           p.sku,
           p.name,
           p."costPrice"                                  AS "costPrice",
           COALESCE(SUM(b.quantity), 0)                   AS "onHand",
           COALESCE(SUM(b.quantity), 0) * p."costPrice"   AS "value"
    FROM products p
    LEFT JOIN inventory_balances b ON b."productId" = p.id
    WHERE p."isActive" = true
    GROUP BY p.id
    ORDER BY "value" DESC
  `;
}

export function salesInWindow(from: Date, to: Date) {
  const issued = prisma.invoice.aggregate({
    _sum: { total: true },
    _count: true,
    where: { status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.PAID] }, issueDate: { gte: from, lte: to } },
  });
  const paid = prisma.invoice.aggregate({
    _sum: { total: true },
    _count: true,
    where: { status: InvoiceStatus.PAID, issueDate: { gte: from, lte: to } },
  });
  return Promise.all([issued, paid]);
}

export function dashboardCounts() {
  return Promise.all([
    prisma.product.count({ where: { isActive: true } }),
    prisma.purchaseOrder.count({
      where: {
        status: {
          in: [
            PurchaseOrderStatus.SUBMITTED,
            PurchaseOrderStatus.APPROVED,
            PurchaseOrderStatus.PARTIALLY_RECEIVED,
          ],
        },
      },
    }),
    prisma.salesOrder.count({
      where: {
        status: { in: [SalesOrderStatus.CONFIRMED, SalesOrderStatus.PARTIALLY_SHIPPED] },
      },
    }),
    prisma.invoice.count({ where: { status: InvoiceStatus.ISSUED } }),
  ]);
}

export type { Prisma };
