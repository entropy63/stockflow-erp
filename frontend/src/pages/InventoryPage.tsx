import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, type Query } from '../lib/api';
import { useAction, useOptions } from '../lib/useResource';
import { useAuth } from '../auth/AuthContext';
import { PageHeader, Card, Button, Spinner, ErrorState, EmptyState, Badge, Pagination } from '../components/ui';
import { FormModal } from '../components/Modal';
import { Field, Input, Select, Textarea } from '../components/form';
import { qty, dateTime, humanize, statusTone } from '../lib/format';
import type {
  InventoryBalance,
  Product,
  Warehouse,
  StockMovement,
  Paginated,
  AdjustmentReason,
} from '../types';

type Tab = 'balances' | 'movements';

const REASONS: AdjustmentReason[] = ['DAMAGE', 'LOSS', 'THEFT', 'COUNT_CORRECTION', 'EXPIRY', 'OTHER'];

interface LineRow {
  key: number;
  productId: string;
  quantity: string;
}

let lineKey = 1;
const emptyRow = (): LineRow => ({ key: lineKey++, productId: '', quantity: '' });

// Shared product-line editor for adjustments and transfers.
function LineEditor({
  rows,
  setRows,
  products,
  allowNegative,
}: {
  rows: LineRow[];
  setRows: (rows: LineRow[]) => void;
  products: Product[];
  allowNegative: boolean;
}) {
  const update = (key: number, patch: Partial<LineRow>) =>
    setRows(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Product</th>
              <th style={{ width: 140 }}>Quantity</th>
              <th style={{ width: 40 }} />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <td>
                  <Select
                    value={row.productId}
                    onChange={(e) => update(row.key, { productId: e.target.value })}
                    placeholder="Select product…"
                    options={products.map((p) => ({ value: p.id, label: `${p.sku} · ${p.name}` }))}
                  />
                </td>
                <td>
                  <Input
                    type="number"
                    step="0.001"
                    min={allowNegative ? undefined : '0'}
                    value={row.quantity}
                    onChange={(e) => update(row.key, { quantity: e.target.value })}
                  />
                </td>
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
      <Button size="sm" type="button" onClick={() => setRows([...rows, emptyRow()])} style={{ marginTop: 12 }}>
        + Add line
      </Button>
      {allowNegative && (
        <p className="field__hint" style={{ marginTop: 10 }}>
          Use positive quantities to add stock, negative to remove it.
        </p>
      )}
    </div>
  );
}

function AdjustmentForm({
  warehouses,
  products,
  onClose,
}: {
  warehouses: Warehouse[];
  products: Product[];
  onClose: () => void;
}) {
  const [warehouseId, setWarehouseId] = useState('');
  const [reason, setReason] = useState<AdjustmentReason>('COUNT_CORRECTION');
  const [notes, setNotes] = useState('');
  const [rows, setRows] = useState<LineRow[]>([emptyRow()]);

  const save = useAction((body: unknown) => api.post('/inventory/adjustments', body), {
    invalidate: ['inventory-balances', 'inventory-movements', 'dashboard', 'low-stock'],
    success: 'Adjustment posted',
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const lines = rows
      .filter((r) => r.productId && r.quantity && Number(r.quantity) !== 0)
      .map((r) => ({ productId: r.productId, quantity: Number(r.quantity) }));
    if (lines.length === 0) return;
    try {
      await save.mutateAsync({ warehouseId, reason, notes: notes.trim() || undefined, lines });
      onClose();
    } catch {
      /* toast shown by useAction */
    }
  }

  return (
    <FormModal
      title="New stock adjustment"
      formId="adjustment-form"
      busy={save.isPending}
      onClose={onClose}
      submitLabel="Post adjustment"
      wide
    >
      <form id="adjustment-form" onSubmit={onSubmit}>
        <div className="form-grid">
          <Field label="Warehouse">
            <Select
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              placeholder="Select warehouse…"
              options={warehouses.map((w) => ({ value: w.id, label: `${w.code} · ${w.name}` }))}
              required
            />
          </Field>
          <Field label="Reason">
            <Select
              value={reason}
              onChange={(e) => setReason(e.target.value as AdjustmentReason)}
              options={REASONS.map((r) => ({ value: r, label: humanize(r) }))}
            />
          </Field>
          <Field label="Notes" full>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
        <LineEditor rows={rows} setRows={setRows} products={products} allowNegative />
      </form>
    </FormModal>
  );
}

function TransferForm({
  warehouses,
  products,
  onClose,
}: {
  warehouses: Warehouse[];
  products: Product[];
  onClose: () => void;
}) {
  const [fromWarehouseId, setFrom] = useState('');
  const [toWarehouseId, setTo] = useState('');
  const [notes, setNotes] = useState('');
  const [rows, setRows] = useState<LineRow[]>([emptyRow()]);

  const save = useAction((body: unknown) => api.post('/inventory/transfers', body), {
    invalidate: ['inventory-balances', 'inventory-movements'],
    success: 'Transfer posted',
  });

  const sameWarehouse = fromWarehouseId !== '' && fromWarehouseId === toWarehouseId;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (sameWarehouse) return;
    const lines = rows
      .filter((r) => r.productId && Number(r.quantity) > 0)
      .map((r) => ({ productId: r.productId, quantity: Number(r.quantity) }));
    if (lines.length === 0) return;
    try {
      await save.mutateAsync({ fromWarehouseId, toWarehouseId, notes: notes.trim() || undefined, lines });
      onClose();
    } catch {
      /* toast shown by useAction */
    }
  }

  return (
    <FormModal
      title="New stock transfer"
      formId="transfer-form"
      busy={save.isPending}
      onClose={onClose}
      submitLabel="Post transfer"
      wide
    >
      <form id="transfer-form" onSubmit={onSubmit}>
        <div className="form-grid">
          <Field label="From warehouse">
            <Select
              value={fromWarehouseId}
              onChange={(e) => setFrom(e.target.value)}
              placeholder="Select warehouse…"
              options={warehouses.map((w) => ({ value: w.id, label: `${w.code} · ${w.name}` }))}
              required
            />
          </Field>
          <Field label="To warehouse" error={sameWarehouse ? 'Must differ from source' : undefined}>
            <Select
              value={toWarehouseId}
              onChange={(e) => setTo(e.target.value)}
              placeholder="Select warehouse…"
              options={warehouses.map((w) => ({ value: w.id, label: `${w.code} · ${w.name}` }))}
              required
            />
          </Field>
          <Field label="Notes" full>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
        <LineEditor rows={rows} setRows={setRows} products={products} allowNegative={false} />
      </form>
    </FormModal>
  );
}

export function InventoryPage() {
  const { can } = useAuth();
  const [tab, setTab] = useState<Tab>('balances');
  const [warehouseId, setWarehouseId] = useState('');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<null | 'adjust' | 'transfer'>(null);

  const { data: whData } = useOptions<Warehouse>('warehouses', '/warehouses');
  const { data: prodData } = useOptions<Product>('products', '/products');
  const warehouses = whData?.data ?? [];
  const products = prodData?.data ?? [];

  const query: Query = { page, pageSize: 20 };
  if (warehouseId) query.warehouseId = warehouseId;

  const balances = useQuery({
    queryKey: ['inventory-balances', query],
    queryFn: () => api.get<Paginated<InventoryBalance>>('/inventory/balances', query),
    enabled: tab === 'balances',
  });
  const movements = useQuery({
    queryKey: ['inventory-movements', query],
    queryFn: () => api.get<Paginated<StockMovement>>('/inventory/movements', query),
    enabled: tab === 'movements',
  });

  const active = tab === 'balances' ? balances : movements;

  function switchTab(t: Tab) {
    setTab(t);
    setPage(1);
  }

  return (
    <div>
      <PageHeader
        title="Stock"
        subtitle="On-hand balances and the movement ledger"
        actions={
          <>
            {can('inventory:adjust') && (
              <Button variant="secondary" onClick={() => setModal('adjust')}>
                Adjust
              </Button>
            )}
            {can('inventory:transfer') && (
              <Button variant="primary" onClick={() => setModal('transfer')}>
                Transfer
              </Button>
            )}
          </>
        }
      />

      <div className="filter-bar">
        <div className="btn-row">
          <Button variant={tab === 'balances' ? 'primary' : 'secondary'} onClick={() => switchTab('balances')}>
            Balances
          </Button>
          <Button variant={tab === 'movements' ? 'primary' : 'secondary'} onClick={() => switchTab('movements')}>
            Movements
          </Button>
        </div>
        <Select
          value={warehouseId}
          onChange={(e) => {
            setWarehouseId(e.target.value);
            setPage(1);
          }}
          placeholder="All warehouses"
          options={warehouses.map((w) => ({ value: w.id, label: `${w.code} · ${w.name}` }))}
        />
      </div>

      <Card>
        {active.isLoading ? (
          <Spinner center />
        ) : active.isError ? (
          <ErrorState message={active.error instanceof Error ? active.error.message : 'Error'} />
        ) : !active.data || active.data.data.length === 0 ? (
          <EmptyState title="Nothing here yet" message="No records match the current filter." />
        ) : tab === 'balances' ? (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Product</th>
                    <th>Warehouse</th>
                    <th className="num">On hand</th>
                  </tr>
                </thead>
                <tbody>
                  {balances.data!.data.map((b) => (
                    <tr key={b.id}>
                      <td className="mono">{b.product?.sku}</td>
                      <td>
                        <strong>{b.product?.name}</strong> <span className="subtle">{b.product?.unit}</span>
                      </td>
                      <td>{b.warehouse?.code}</td>
                      <td className="num">{qty(b.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={balances.data!.meta.page}
              totalPages={balances.data!.meta.totalPages}
              total={balances.data!.meta.total}
              onChange={setPage}
            />
          </>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Product</th>
                    <th>Warehouse</th>
                    <th>Type</th>
                    <th className="num">Quantity</th>
                    <th>Reference</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.data!.data.map((m) => {
                    const q = Number(m.quantity);
                    return (
                      <tr key={m.id}>
                        <td className="nowrap">{dateTime(m.createdAt)}</td>
                        <td>
                          <span className="mono">{m.product?.sku}</span> {m.product?.name}
                        </td>
                        <td>{m.warehouse?.code}</td>
                        <td>
                          <Badge tone={statusTone(m.type)}>{humanize(m.type)}</Badge>
                        </td>
                        <td className="num" style={{ color: q < 0 ? 'var(--danger)' : 'var(--success)' }}>
                          {q > 0 ? '+' : ''}
                          {qty(m.quantity)}
                        </td>
                        <td className="subtle">{humanize(m.referenceType)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              page={movements.data!.meta.page}
              totalPages={movements.data!.meta.totalPages}
              total={movements.data!.meta.total}
              onChange={setPage}
            />
          </>
        )}
      </Card>

      {modal === 'adjust' && (
        <AdjustmentForm warehouses={warehouses} products={products} onClose={() => setModal(null)} />
      )}
      {modal === 'transfer' && (
        <TransferForm warehouses={warehouses} products={products} onClose={() => setModal(null)} />
      )}
    </div>
  );
}
