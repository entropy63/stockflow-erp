import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import {
  PageHeader,
  Card,
  Button,
  Spinner,
  ErrorState,
  EmptyState,
  Badge,
} from '../components/ui';
import { Field, Input } from '../components/form';
import { money, qty, count } from '../lib/format';
import { toCsv, downloadCsv, today } from '../lib/csv';
import type { LowStockItem, Valuation, SalesSummary } from '../types';

type Tab = 'low-stock' | 'valuation' | 'sales';

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

function ExportBar({ onExport }: { onExport: () => void }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '12px 20px 0' }}>
      <Button size="sm" onClick={onExport}>
        ⬇ Export CSV
      </Button>
    </div>
  );
}

function LowStockReport() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['report-low-stock'],
    queryFn: () => api.get<{ items: LowStockItem[] }>('/reports/low-stock'),
  });

  if (isLoading) return <Spinner center />;
  if (isError) return <ErrorState message={error instanceof Error ? error.message : 'Error'} />;
  if (!data || data.items.length === 0)
    return (
      <EmptyState
        icon="✅"
        title="Everything's stocked"
        message="No products are at or below their reorder point."
      />
    );

  const items = data.items;
  return (
    <>
    <ExportBar
      onExport={() =>
        downloadCsv(
          `low-stock-${today()}.csv`,
          toCsv(items, [
            { header: 'SKU', value: (r) => r.sku },
            { header: 'Product', value: (r) => r.name },
            { header: 'On hand', value: (r) => r.onHand },
            { header: 'Reorder point', value: (r) => r.reorderPoint },
            { header: 'Status', value: (r) => (r.onHand <= 0 ? 'Out of stock' : 'Low') },
          ]),
        )
      }
    />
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
          {data.items.map((item) => (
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
    </>
  );
}

function ValuationReport() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['report-valuation'],
    queryFn: () => api.get<Valuation>('/reports/inventory-valuation'),
  });

  if (isLoading) return <Spinner center />;
  if (isError) return <ErrorState message={error instanceof Error ? error.message : 'Error'} />;
  if (!data || data.items.length === 0)
    return <EmptyState title="No stock on hand" message="Once you hold inventory it'll be valued here." />;

  const valuation = data;
  return (
    <>
      <ExportBar
        onExport={() =>
          downloadCsv(
            `inventory-valuation-${today()}.csv`,
            toCsv(valuation.items, [
              { header: 'SKU', value: (r) => r.sku },
              { header: 'Product', value: (r) => r.name },
              { header: 'On hand', value: (r) => r.onHand },
              { header: 'Unit cost', value: (r) => r.costPrice },
              { header: 'Value', value: (r) => r.value },
            ]) + `\r\n,,,Total,${valuation.totalValue}`,
          )
        }
      />
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Product</th>
              <th className="num">On hand</th>
              <th className="num">Unit cost</th>
              <th className="num">Value</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item) => (
              <tr key={item.productId}>
                <td className="mono">{item.sku}</td>
                <td>
                  <strong>{item.name}</strong>
                </td>
                <td className="num">{qty(item.onHand)}</td>
                <td className="num">{money(item.costPrice)}</td>
                <td className="num">{money(item.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
        <div className="totals">
          <div className="totals__row totals__row--grand">
            <span>Total value (at cost)</span>
            <span>{money(data.totalValue)}</span>
          </div>
        </div>
      </div>
    </>
  );
}

function SalesReport() {
  const today = new Date();
  const [from, setFrom] = useState(isoDay(new Date(Date.now() - 30 * 86_400_000)));
  const [to, setTo] = useState(isoDay(today));

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['report-sales', from, to],
    queryFn: () => api.get<SalesSummary>('/reports/sales-summary', { from, to }),
  });

  return (
    <div className="card__body">
      <div className="filter-bar" style={{ marginBottom: 24 }}>
        <Field label="From">
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="To">
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
        <Button variant="primary" onClick={() => refetch()} disabled={isFetching} style={{ alignSelf: 'flex-end', marginBottom: 16 }}>
          {isFetching ? 'Loading…' : 'Refresh'}
        </Button>
        {data && (
          <Button
            onClick={() =>
              downloadCsv(
                `sales-summary-${from}-to-${to}.csv`,
                toCsv([data], [
                  { header: 'From', value: () => from },
                  { header: 'To', value: () => to },
                  { header: 'Invoices', value: (r) => r.invoiceCount },
                  { header: 'Invoiced total', value: (r) => r.invoicedTotal },
                  { header: 'Paid invoices', value: (r) => r.paidCount },
                  { header: 'Paid total', value: (r) => r.paidTotal },
                  { header: 'Outstanding', value: (r) => Math.round((r.invoicedTotal - r.paidTotal) * 100) / 100 },
                ]),
              )
            }
            style={{ alignSelf: 'flex-end', marginBottom: 16 }}
          >
            ⬇ Export CSV
          </Button>
        )}
      </div>

      {isLoading ? (
        <Spinner center />
      ) : isError ? (
        <ErrorState message={error instanceof Error ? error.message : 'Error'} />
      ) : !data ? null : (
        <div className="stat-grid" style={{ marginBottom: 0 }}>
          <div className="stat">
            <div className="stat__label">Invoiced</div>
            <div className="stat__value">{money(data.invoicedTotal)}</div>
            <div className="stat__hint">{count(data.invoiceCount)} invoices</div>
          </div>
          <div className="stat">
            <div className="stat__label">Paid</div>
            <div className="stat__value">{money(data.paidTotal)}</div>
            <div className="stat__hint">{count(data.paidCount)} paid</div>
          </div>
          <div className="stat">
            <div className="stat__label">Outstanding</div>
            <div className="stat__value">{money(data.invoicedTotal - data.paidTotal)}</div>
            <div className="stat__hint">Invoiced minus paid</div>
          </div>
        </div>
      )}
    </div>
  );
}

const TABS: { key: Tab; label: string }[] = [
  { key: 'low-stock', label: 'Low stock' },
  { key: 'valuation', label: 'Inventory valuation' },
  { key: 'sales', label: 'Sales summary' },
];

export function ReportsPage() {
  const [tab, setTab] = useState<Tab>('low-stock');

  return (
    <div>
      <PageHeader title="Reports" subtitle="Insight into stock and sales" />

      <div className="filter-bar">
        <div className="btn-row">
          {TABS.map((t) => (
            <Button
              key={t.key}
              variant={tab === t.key ? 'primary' : 'secondary'}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </Button>
          ))}
        </div>
      </div>

      <Card>
        {tab === 'low-stock' && <LowStockReport />}
        {tab === 'valuation' && <ValuationReport />}
        {tab === 'sales' && <SalesReport />}
      </Card>
    </div>
  );
}
