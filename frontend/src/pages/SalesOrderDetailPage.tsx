import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useOne, useAction, useOptions } from '../lib/useResource';
import { useAuth } from '../auth/AuthContext';
import { Spinner, ErrorState, Button } from '../components/ui';
import { FormModal, ConfirmModal } from '../components/Modal';
import { Field, Select, Input, Textarea } from '../components/form';
import { OrderForm } from '../components/OrderForm';
import { OrderDetailLayout } from '../components/OrderDetailLayout';
import { money, qty, date } from '../lib/format';
import type { SalesOrder, SalesOrderLine, Warehouse } from '../types';

const shippable = (l: SalesOrderLine) => Number(l.quantity) - Number(l.shippedQty);
const invoiceable = (l: SalesOrderLine) => Number(l.shippedQty) - Number(l.invoicedQty);

const INVALIDATE = ['sales-order', 'sales-orders', 'dashboard'];
const INVALIDATE_STOCK = [...INVALIDATE, 'inventory-balances', 'inventory-movements'];

function ShipModal({ order, onClose }: { order: SalesOrder; onClose: () => void }) {
  const { data: whData } = useOptions<Warehouse>('warehouses', '/warehouses');
  const warehouses = whData?.data ?? [];
  const openLines = (order.lines ?? []).filter((l) => shippable(l) > 0);

  const [warehouseId, setWarehouseId] = useState('');
  const [qtys, setQtys] = useState<Record<string, string>>(() =>
    Object.fromEntries(openLines.map((l) => [l.id, String(shippable(l))])),
  );

  const ship = useAction((body: unknown) => api.post(`/sales-orders/${order.id}/shipments`, body), {
    invalidate: INVALIDATE_STOCK,
    success: 'Shipment posted',
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!warehouseId) return;
    const lines = openLines
      .map((l) => ({ salesOrderLineId: l.id, quantity: Number(qtys[l.id]) || 0 }))
      .filter((l) => l.quantity > 0);
    if (lines.length === 0) return;
    try {
      await ship.mutateAsync({ warehouseId, lines });
      onClose();
    } catch {
      /* toast shown by useAction */
    }
  }

  return (
    <FormModal
      title={`Ship ${order.number}`}
      formId="ship-form"
      busy={ship.isPending}
      onClose={onClose}
      submitLabel="Post shipment"
      wide
    >
      <form id="ship-form" onSubmit={onSubmit}>
        <Field label="Shipping from warehouse">
          <Select
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            placeholder="Select warehouse…"
            options={warehouses.map((w) => ({ value: w.id, label: `${w.code} · ${w.name}` }))}
            required
          />
        </Field>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th className="num">Ordered</th>
                <th className="num">Shipped</th>
                <th className="num">Remaining</th>
                <th className="num" style={{ width: 140 }}>
                  Ship now
                </th>
              </tr>
            </thead>
            <tbody>
              {openLines.map((l) => (
                <tr key={l.id}>
                  <td>
                    <span className="mono">{l.product?.sku}</span> {l.product?.name}
                  </td>
                  <td className="num">{qty(l.quantity)}</td>
                  <td className="num">{qty(l.shippedQty)}</td>
                  <td className="num">{qty(shippable(l))}</td>
                  <td>
                    <Input
                      type="number"
                      step="0.001"
                      min="0"
                      max={shippable(l)}
                      value={qtys[l.id] ?? ''}
                      onChange={(e) => setQtys((q) => ({ ...q, [l.id]: e.target.value }))}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="field__hint" style={{ marginTop: 10 }}>
          Shipped stock is issued from the selected warehouse. Set a line to 0 to skip it.
        </p>
      </form>
    </FormModal>
  );
}

function InvoiceModal({ order, onClose }: { order: SalesOrder; onClose: () => void }) {
  const navigate = useNavigate();
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  const create = useAction((body: unknown) => api.post(`/sales-orders/${order.id}/invoices`, body), {
    invalidate: [...INVALIDATE, 'invoices'],
    success: 'Invoice created',
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await create.mutateAsync({
        dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
        notes: notes.trim() || undefined,
      });
      onClose();
      navigate('/invoices');
    } catch {
      /* toast shown by useAction */
    }
  }

  return (
    <FormModal
      title={`Invoice ${order.number}`}
      formId="invoice-form"
      busy={create.isPending}
      onClose={onClose}
      submitLabel="Create invoice"
    >
      <form id="invoice-form" onSubmit={onSubmit}>
        <p className="muted" style={{ marginTop: 0 }}>
          A new invoice will be raised for all shipped quantities that haven't been invoiced yet.
        </p>
        <div className="form-grid">
          <Field label="Due date">
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Notes" full>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>
      </form>
    </FormModal>
  );
}

export function SalesOrderDetailPage() {
  const { id = '' } = useParams();
  const { can } = useAuth();
  const { data: order, isLoading, isError, error } = useOne<SalesOrder>(
    'sales-order',
    `/sales-orders/${id}`,
    'order',
    Boolean(id),
  );

  const [editing, setEditing] = useState(false);
  const [shipping, setShipping] = useState(false);
  const [invoicing, setInvoicing] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const confirm = useAction<void>(() => api.post(`/sales-orders/${id}/confirm`, {}), {
    invalidate: INVALIDATE,
    success: 'Sales order confirmed',
  });
  const cancel = useAction<void>(() => api.post(`/sales-orders/${id}/cancel`, {}), {
    invalidate: INVALIDATE,
    success: 'Sales order cancelled',
  });

  if (isLoading) return <Spinner center />;
  if (isError || !order)
    return <ErrorState message={error instanceof Error ? error.message : 'Order not found'} />;

  const lines = order.lines ?? [];
  const canWrite = can('sales:write');
  const isDraft = order.status === 'DRAFT';
  const canShip =
    can('sales:ship') &&
    ['CONFIRMED', 'PARTIALLY_SHIPPED'].includes(order.status) &&
    lines.some((l) => shippable(l) > 0);
  const canInvoice = can('sales:invoice') && lines.some((l) => invoiceable(l) > 0);
  const canCancel = canWrite && ['DRAFT', 'CONFIRMED'].includes(order.status);
  const busy = confirm.isPending || cancel.isPending;

  const actions = (
    <>
      {isDraft && canWrite && (
        <Button onClick={() => setEditing(true)} disabled={busy}>
          Edit
        </Button>
      )}
      {isDraft && canWrite && (
        <Button variant="primary" onClick={() => confirm.mutate()} disabled={busy}>
          Confirm
        </Button>
      )}
      {canShip && (
        <Button variant="primary" onClick={() => setShipping(true)} disabled={busy}>
          Ship
        </Button>
      )}
      {canInvoice && (
        <Button variant="primary" onClick={() => setInvoicing(true)} disabled={busy}>
          Invoice
        </Button>
      )}
      {canCancel && (
        <Button variant="danger" onClick={() => setCancelling(true)} disabled={busy}>
          Cancel
        </Button>
      )}
    </>
  );

  return (
    <>
      <OrderDetailLayout<SalesOrderLine>
        backTo="/sales-orders"
        backLabel="Sales orders"
        number={order.number}
        status={order.status}
        subtitle={order.customer?.name}
        actions={actions}
        notes={order.notes}
        fields={[
          { label: 'Customer', value: order.customer?.name ?? '—' },
          { label: 'Order date', value: date(order.orderDate) },
          { label: 'Total', value: money(order.total) },
        ]}
        lines={lines}
        priceHeader="Unit price"
        price={(l) => l.unitPrice}
        progressColumns={[
          { header: 'Shipped', render: (l) => `${qty(l.shippedQty)} / ${qty(l.quantity)}` },
          { header: 'Invoiced', render: (l) => `${qty(l.invoicedQty)} / ${qty(l.quantity)}` },
        ]}
        totals={{ subtotal: order.subtotal, taxTotal: order.taxTotal, total: order.total }}
      />

      {editing && <OrderForm mode="sales" initial={order} onClose={() => setEditing(false)} />}
      {shipping && <ShipModal order={order} onClose={() => setShipping(false)} />}
      {invoicing && <InvoiceModal order={order} onClose={() => setInvoicing(false)} />}
      {cancelling && (
        <ConfirmModal
          title="Cancel sales order"
          message={
            <>
              Cancel <strong>{order.number}</strong>? This can't be undone.
            </>
          }
          confirmLabel="Cancel order"
          danger
          busy={cancel.isPending}
          onConfirm={async () => {
            await cancel.mutateAsync();
            setCancelling(false);
          }}
          onClose={() => setCancelling(false)}
        />
      )}
    </>
  );
}
