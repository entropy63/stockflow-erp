import { useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useAction, useOptions } from '../lib/useResource';
import { FormModal } from './Modal';
import { Button } from './ui';
import { Field, Input, Select, Textarea } from './form';
import { computeLine, sumParts } from '../lib/pricing';
import { money } from '../lib/format';
import type { Customer, Product, PurchaseOrder, SalesOrder, Supplier } from '../types';

type Mode = 'purchase' | 'sales';

interface OrderLine {
  key: number;
  productId: string;
  quantity: string;
  price: string;
  discountPct: string;
  taxRate: string;
}

let lineKey = 1;
const blankLine = (): OrderLine => ({
  key: lineKey++,
  productId: '',
  quantity: '1',
  price: '',
  discountPct: '0',
  taxRate: '0',
});

const CONFIG = {
  purchase: {
    partnerKey: 'suppliers',
    partnerEndpoint: '/suppliers',
    partnerLabel: 'Supplier',
    priceLabel: 'Unit cost',
    priceField: 'unitCost' as const,
    endpoint: '/purchase-orders',
    queryKey: 'purchase-orders',
    detailKey: 'purchase-order',
    partnerField: 'supplierId' as const,
    productPrice: (p: Product) => p.costPrice,
  },
  sales: {
    partnerKey: 'customers',
    partnerEndpoint: '/customers',
    partnerLabel: 'Customer',
    priceLabel: 'Unit price',
    priceField: 'unitPrice' as const,
    endpoint: '/sales-orders',
    queryKey: 'sales-orders',
    detailKey: 'sales-order',
    partnerField: 'customerId' as const,
    productPrice: (p: Product) => p.sellPrice,
  },
};

function toRows(order: PurchaseOrder | SalesOrder | null, mode: Mode): OrderLine[] {
  if (!order?.lines || order.lines.length === 0) return [blankLine()];
  return order.lines.map((l) => ({
    key: lineKey++,
    productId: l.productId,
    quantity: l.quantity,
    price: mode === 'purchase' ? (l as { unitCost: string }).unitCost : (l as { unitPrice: string }).unitPrice,
    discountPct: l.discountPct,
    taxRate: l.taxRate,
  }));
}

export function OrderForm({
  mode,
  initial,
  onClose,
}: {
  mode: Mode;
  initial: PurchaseOrder | SalesOrder | null;
  onClose: () => void;
}) {
  const cfg = CONFIG[mode];
  const { data: partnerData } = useOptions<Supplier | Customer>(cfg.partnerKey, cfg.partnerEndpoint);
  const { data: productData } = useOptions<Product>('products', '/products');
  const partners = partnerData?.data ?? [];
  const products = productData?.data ?? [];
  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const initialPartnerId = initial
    ? mode === 'purchase'
      ? (initial as PurchaseOrder).supplierId
      : (initial as SalesOrder).customerId
    : '';

  const [partnerId, setPartnerId] = useState(initialPartnerId);
  const [expectedDate, setExpectedDate] = useState(
    mode === 'purchase' && (initial as PurchaseOrder)?.expectedDate
      ? (initial as PurchaseOrder).expectedDate!.slice(0, 10)
      : '',
  );
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [rows, setRows] = useState<OrderLine[]>(toRows(initial, mode));

  const save = useAction(
    (body: unknown) =>
      initial ? api.patch(`${cfg.endpoint}/${initial.id}`, body) : api.post(cfg.endpoint, body),
    {
      invalidate: [cfg.queryKey, cfg.detailKey],
      success: initial ? 'Order updated' : 'Order created',
    },
  );

  const updateRow = (key: number, patch: Partial<OrderLine>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  // Selecting a product pre-fills the price from the catalog.
  function onPickProduct(key: number, productId: string) {
    const product = productById.get(productId);
    updateRow(key, {
      productId,
      price: product ? cfg.productPrice(product) : '',
    });
  }

  const parts = rows.map((r) =>
    computeLine(Number(r.quantity) || 0, Number(r.price) || 0, Number(r.discountPct) || 0, Number(r.taxRate) || 0),
  );
  const totals = sumParts(parts);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const lines = rows
      .filter((r) => r.productId && Number(r.quantity) > 0)
      .map((r) => ({
        productId: r.productId,
        quantity: Number(r.quantity),
        [cfg.priceField]: Number(r.price) || 0,
        discountPct: Number(r.discountPct) || 0,
        taxRate: Number(r.taxRate) || 0,
      }));
    if (!partnerId || lines.length === 0) return;

    const body: Record<string, unknown> = {
      [cfg.partnerField]: partnerId,
      notes: notes.trim() || (initial ? null : undefined),
      lines,
    };
    if (mode === 'purchase') {
      body.expectedDate = expectedDate ? new Date(expectedDate).toISOString() : initial ? null : undefined;
    }
    try {
      await save.mutateAsync(body);
      onClose();
    } catch {
      /* toast shown by useAction */
    }
  }

  return (
    <FormModal
      title={initial ? `Edit ${initial.number}` : mode === 'purchase' ? 'New purchase order' : 'New sales order'}
      formId="order-form"
      busy={save.isPending}
      onClose={onClose}
      submitLabel={initial ? 'Save changes' : 'Create order'}
      wide
    >
      <form id="order-form" onSubmit={onSubmit}>
        <div className="form-grid">
          <Field label={cfg.partnerLabel}>
            <Select
              value={partnerId}
              onChange={(e) => setPartnerId(e.target.value)}
              placeholder={`Select ${cfg.partnerLabel.toLowerCase()}…`}
              options={partners.map((p) => ({ value: p.id, label: p.name }))}
              required
            />
          </Field>
          {mode === 'purchase' && (
            <Field label="Expected date">
              <Input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
            </Field>
          )}
          <Field label="Notes" full>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </Field>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th style={{ width: 90 }}>Qty</th>
                <th style={{ width: 110 }}>{cfg.priceLabel}</th>
                <th style={{ width: 80 }}>Disc %</th>
                <th style={{ width: 80 }}>Tax %</th>
                <th className="num" style={{ width: 110 }}>
                  Total
                </th>
                <th style={{ width: 36 }} />
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={row.key}>
                  <td>
                    <Select
                      value={row.productId}
                      onChange={(e) => onPickProduct(row.key, e.target.value)}
                      placeholder="Select…"
                      options={products.map((p) => ({ value: p.id, label: `${p.sku} · ${p.name}` }))}
                    />
                  </td>
                  <td>
                    <Input
                      type="number"
                      step="0.001"
                      min="0"
                      value={row.quantity}
                      onChange={(e) => updateRow(row.key, { quantity: e.target.value })}
                    />
                  </td>
                  <td>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={row.price}
                      onChange={(e) => updateRow(row.key, { price: e.target.value })}
                    />
                  </td>
                  <td>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={row.discountPct}
                      onChange={(e) => updateRow(row.key, { discountPct: e.target.value })}
                    />
                  </td>
                  <td>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={row.taxRate}
                      onChange={(e) => updateRow(row.key, { taxRate: e.target.value })}
                    />
                  </td>
                  <td className="num">{money(parts[i].total)}</td>
                  <td>
                    {rows.length > 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        type="button"
                        onClick={() => setRows(rows.filter((r) => r.key !== row.key))}
                      >
                        ✕
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-start', marginTop: 12 }}>
          <Button size="sm" type="button" onClick={() => setRows([...rows, blankLine()])}>
            + Add line
          </Button>
          <div className="totals">
            <div className="totals__row">
              <span className="muted">Subtotal</span>
              <span>{money(totals.subtotal)}</span>
            </div>
            <div className="totals__row">
              <span className="muted">Tax</span>
              <span>{money(totals.tax)}</span>
            </div>
            <div className="totals__row totals__row--grand">
              <span>Total</span>
              <span>{money(totals.total)}</span>
            </div>
          </div>
        </div>
      </form>
    </FormModal>
  );
}
