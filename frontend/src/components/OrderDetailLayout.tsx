import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card, StatusBadge } from './ui';
import { money, qty } from '../lib/format';

export interface DetailField {
  label: string;
  value: ReactNode;
}

export interface LineColumn<L> {
  header: string;
  render: (line: L) => ReactNode;
}

// Minimal shape shared by purchase- and sales-order lines.
interface OrderLineBase {
  id: string;
  product?: { sku: string; name: string; unit: string } | null;
  quantity: string;
  discountPct: string;
  taxRate: string;
  lineTotal: string;
}

export function OrderDetailLayout<L extends OrderLineBase>({
  backTo,
  backLabel,
  number,
  status,
  subtitle,
  fields,
  actions,
  notes,
  lines,
  priceHeader,
  price,
  progressColumns = [],
  totals,
  children,
}: {
  backTo: string;
  backLabel: string;
  number: string;
  status: string;
  subtitle?: ReactNode;
  fields: DetailField[];
  actions?: ReactNode;
  notes?: string | null;
  lines: L[];
  priceHeader: string;
  price: (line: L) => string;
  progressColumns?: LineColumn<L>[];
  totals: { subtotal: string; taxTotal: string; total: string };
  children?: ReactNode;
}) {
  return (
    <div className="stack">
      <div>
        <Link to={backTo} className="back-link">
          ← {backLabel}
        </Link>
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <h1 className="page-header__title">{number}</h1>
              <StatusBadge status={status} />
            </div>
            {subtitle && <div className="page-header__subtitle">{subtitle}</div>}
          </div>
          {actions && <div className="page-header__actions">{actions}</div>}
        </div>
      </div>

      <Card title="Details">
        <div className="card__body">
          <div className="detail-grid">
            {fields.map((f) => (
              <div key={f.label}>
                <div className="detail-item__label">{f.label}</div>
                <div className="detail-item__value">{f.value}</div>
              </div>
            ))}
          </div>
          {notes && (
            <p className="muted" style={{ marginTop: 16, marginBottom: 0 }}>
              {notes}
            </p>
          )}
        </div>
      </Card>

      <Card title="Lines">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th className="num">Qty</th>
                {progressColumns.map((c) => (
                  <th key={c.header} className="num">
                    {c.header}
                  </th>
                ))}
                <th className="num">{priceHeader}</th>
                <th className="num">Disc</th>
                <th className="num">Tax</th>
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.id}>
                  <td>
                    <span className="mono">{l.product?.sku}</span>{' '}
                    <span>{l.product?.name}</span>
                  </td>
                  <td className="num">{qty(l.quantity)}</td>
                  {progressColumns.map((c) => (
                    <td key={c.header} className="num">
                      {c.render(l)}
                    </td>
                  ))}
                  <td className="num">{money(price(l))}</td>
                  <td className="num">{Number(l.discountPct)}%</td>
                  <td className="num">{Number(l.taxRate)}%</td>
                  <td className="num">{money(l.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
          <div className="totals">
            <div className="totals__row">
              <span className="muted">Subtotal</span>
              <span>{money(totals.subtotal)}</span>
            </div>
            <div className="totals__row">
              <span className="muted">Tax</span>
              <span>{money(totals.taxTotal)}</span>
            </div>
            <div className="totals__row totals__row--grand">
              <span>Total</span>
              <span>{money(totals.total)}</span>
            </div>
          </div>
        </div>
      </Card>

      {children}
    </div>
  );
}
