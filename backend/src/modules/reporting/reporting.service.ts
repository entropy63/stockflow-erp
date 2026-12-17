import * as reportingRepo from './reporting.repository';
import type { SalesSummaryQuery } from './reporting.schema';

export async function getLowStock() {
  const rows = await reportingRepo.lowStock();
  return rows.map((r) => ({
    productId: r.id,
    sku: r.sku,
    name: r.name,
    reorderPoint: Number(r.reorderPoint),
    onHand: Number(r.onHand),
  }));
}

export async function getValuation() {
  const rows = await reportingRepo.valuation();
  const items = rows.map((r) => ({
    productId: r.id,
    sku: r.sku,
    name: r.name,
    costPrice: Number(r.costPrice),
    onHand: Number(r.onHand),
    value: Number(r.value),
  }));
  const totalValue = items.reduce((acc, i) => acc + i.value, 0);
  return { items, totalValue: Math.round(totalValue * 100) / 100 };
}

export async function getSalesSummary(query: SalesSummaryQuery) {
  const to = query.to ?? new Date();
  const from = query.from ?? new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [issued, paid] = await reportingRepo.salesInWindow(from, to);
  return {
    from,
    to,
    invoicedTotal: Number(issued._sum.total ?? 0),
    invoiceCount: issued._count,
    paidTotal: Number(paid._sum.total ?? 0),
    paidCount: paid._count,
  };
}

export async function getDashboard() {
  const [counts, valuation, lowStock] = await Promise.all([
    reportingRepo.dashboardCounts(),
    getValuation(),
    getLowStock(),
  ]);
  const [activeProducts, openPurchaseOrders, openSalesOrders, unpaidInvoices] = counts;

  return {
    activeProducts,
    openPurchaseOrders,
    openSalesOrders,
    unpaidInvoices,
    lowStockCount: lowStock.length,
    inventoryValue: valuation.totalValue,
  };
}
