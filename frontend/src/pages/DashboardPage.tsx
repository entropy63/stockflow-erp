import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useLowStock } from '../lib/useLowStock';
import { useAuth } from '../auth/AuthContext';
import { PageHeader, Card, Spinner, ErrorState, EmptyState, Badge } from '../components/ui';
import { money, qty, count } from '../lib/format';
import type { DashboardSummary, LowStockItem } from '../types';

interface StatDef {
  label: string;
  value: string;
  hint?: string;
  to?: string;
}

export function DashboardPage() {
  const { user, can } = useAuth();

  const summary = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get<DashboardSummary>('/reports/dashboard'),
  });

  const lowStock = useLowStock();
  const lowItems: LowStockItem[] = lowStock.data?.items ?? [];
  const outCount = lowItems.filter((i) => i.onHand <= 0).length;

  if (summary.isLoading) return <Spinner center />;
  if (summary.isError)
    return <ErrorState message={summary.error instanceof Error ? summary.error.message : 'Error'} />;

  const s = summary.data!;
  const stats: StatDef[] = [
    { label: 'Inventory value', value: money(s.inventoryValue), hint: 'At cost' },
    { label: 'Active products', value: count(s.activeProducts), to: '/products' },
    { label: 'Open purchase orders', value: count(s.openPurchaseOrders), to: '/purchase-orders' },
    { label: 'Open sales orders', value: count(s.openSalesOrders), to: '/sales-orders' },
    { label: 'Unpaid invoices', value: count(s.unpaidInvoices), to: '/invoices' },
    { label: 'Low-stock items', value: count(s.lowStockCount), to: '/reports' },
  ];

  return (
    <div>
      <PageHeader title={`Welcome back, ${user?.name.split(' ')[0]}`} subtitle="Here's your operation at a glance" />

      {lowItems.length > 0 && (
        <div className={`alert ${outCount > 0 ? 'alert--danger' : ''}`} role="alert">
          <span>
            ⚠️ <strong>{lowItems.length}</strong> product{lowItems.length === 1 ? ' is' : 's are'} at or below
            the reorder point{outCount > 0 && <>, and <strong>{outCount}</strong> {outCount === 1 ? 'is' : 'are'} out of stock</>}.
          </span>
          {can('purchase:write') ? (
            <Link to="/purchase-orders" className="link">
              Create a purchase order →
            </Link>
          ) : (
            <Link to="/reports" className="link">
              View report →
            </Link>
          )}
        </div>
      )}

      <div className="stat-grid">
        {stats.map((stat) => {
          const body = (
            <>
              <div className="stat__label">{stat.label}</div>
              <div className="stat__value">{stat.value}</div>
              {stat.hint && <div className="stat__hint">{stat.hint}</div>}
            </>
          );
          return stat.to ? (
            <Link key={stat.label} to={stat.to} className="stat" style={{ display: 'block' }}>
              {body}
            </Link>
          ) : (
            <div key={stat.label} className="stat">
              {body}
            </div>
          );
        })}
      </div>

      <Card
        title="Low stock"
        actions={
          <Link to="/reports" className="link">
            View report →
          </Link>
        }
      >
        {lowStock.isLoading ? (
          <Spinner center />
        ) : !lowStock.data || lowStock.data.items.length === 0 ? (
          <EmptyState icon="✅" title="Everything's stocked" message="No products are at or below their reorder point." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product</th>
                  <th className="num">On hand</th>
                  <th className="num">Reorder point</th>
                  <th className="right">Status</th>
                </tr>
              </thead>
              <tbody>
                {lowStock.data.items.map((item) => (
                  <tr key={item.productId}>
                    <td className="mono">{item.sku}</td>
                    <td>
                      <strong>{item.name}</strong>
                    </td>
                    <td className="num">{qty(item.onHand)}</td>
                    <td className="num">{qty(item.reorderPoint)}</td>
                    <td className="right">
                      <Badge tone={item.onHand <= 0 ? 'danger' : 'warning'}>
                        {item.onHand <= 0 ? 'Out of stock' : 'Low'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
