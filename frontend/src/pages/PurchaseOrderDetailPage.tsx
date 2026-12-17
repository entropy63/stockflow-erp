import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useOne, useAction, useOptions } from '../lib/useResource';
import { useAuth } from '../auth/AuthContext';
import { Spinner, ErrorState, Button } from '../components/ui';
import { FormModal, ConfirmModal } from '../components/Modal';
import { Field, Select, Input } from '../components/form';
import { OrderForm } from '../components/OrderForm';
import { OrderDetailLayout } from '../components/OrderDetailLayout';
import { money, qty, date, dateTime } from '../lib/format';
import type { PurchaseOrder, PurchaseOrderLine, Warehouse } from '../types';

const remaining = (l: PurchaseOrderLine) => Number(l.quantity) - Number(l.receivedQty);

// Keys to invalidate after any purchase-order change.
const INVALIDATE = ['purchase-order', 'purchase-orders', 'dashboard'];
const INVALIDATE_STOCK = [...INVALIDATE, 'inventory-balances', 'inventory-movements', 'low-stock'];

function ReceiveModal({ order, onClose }: { order: PurchaseOrder; onClose: () => void }) {
  const { data: whData } = useOptions<Warehouse>('warehouses', '/warehouses');
  const warehouses = whData?.data ?? [];
  const openLines = (order.lines ?? []).filter((l) => remaining(l) > 0);

  const [warehouseId, setWarehouseId] = useState('');
  const [qtys, setQtys] = useState<Record<string, string>>(() =>
    Object.fromEntries(openLines.map((l) => [l.id, String(remaining(l))])),
  );

  const receive = useAction((body: unknown) => api.post(`/purchase-orders/${order.id}/receipts`, body), {
    invalidate: INVALIDATE_STOCK,
    success: 'Receipt posted',
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!warehouseId) return;
    const lines = openLines
      .map((l) => ({ purchaseOrderLineId: l.id, quantity: Number(qtys[l.id]) || 0 }))
      .filter((l) => l.quantity > 0);
    if (lines.length === 0) return;
    try {
      await receive.mutateAsync({ warehouseId, lines });
      onClose();
    } catch {
      /* toast shown by useAction */
    }
  }

  return (
    <FormModal
      title={`Receive ${order.number}`}
      formId="receive-form"
      busy={receive.isPending}
      onClose={onClose}
      submitLabel="Post receipt"
      wide
    >
      <form id="receive-form" onSubmit={onSubmit}>
        <Field label="Receiving warehouse">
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
                <th className="num">Received</th>
                <th className="num">Remaining</th>
                <th className="num" style={{ width: 140 }}>
                  Receive now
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
                  <td className="num">{qty(l.receivedQty)}</td>
                  <td className="num">{qty(remaining(l))}</td>
                  <td>
                    <Input
                      type="number"
                      step="0.001"
                      min="0"
                      max={remaining(l)}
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
          Received stock is added to the selected warehouse. Set a line to 0 to skip it.
        </p>
      </form>
    </FormModal>
  );
}

export function PurchaseOrderDetailPage() {
  const { id = '' } = useParams();
  const { can } = useAuth();
  const { data: order, isLoading, isError, error } = useOne<PurchaseOrder>(
    'purchase-order',
    `/purchase-orders/${id}`,
    'order',
    Boolean(id),
  );

  const [editing, setEditing] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const submit = useAction<void>(() => api.post(`/purchase-orders/${id}/submit`, {}), {
    invalidate: INVALIDATE,
    success: 'Submitted for approval',
  });
  const approve = useAction<void>(() => api.post(`/purchase-orders/${id}/approve`, {}), {
    invalidate: INVALIDATE,
    success: 'Purchase order approved',
  });
  const cancel = useAction<void>(() => api.post(`/purchase-orders/${id}/cancel`, {}), {
    invalidate: INVALIDATE,
    success: 'Purchase order cancelled',
  });

  if (isLoading) return <Spinner center />;
  if (isError || !order)
    return <ErrorState message={error instanceof Error ? error.message : 'Order not found'} />;

  const canWrite = can('purchase:write');
  const isDraft = order.status === 'DRAFT';
  const canReceive =
    can('purchase:receive') && (order.status === 'APPROVED' || order.status === 'PARTIALLY_RECEIVED');
  const canCancel =
    canWrite && ['DRAFT', 'SUBMITTED', 'APPROVED', 'PARTIALLY_RECEIVED'].includes(order.status);
  const busy = submit.isPending || approve.isPending || cancel.isPending;

  const actions = (
    <>
      {isDraft && canWrite && (
        <Button onClick={() => setEditing(true)} disabled={busy}>
          Edit
        </Button>
      )}
      {isDraft && canWrite && (
        <Button variant="primary" onClick={() => submit.mutate()} disabled={busy}>
          Submit
        </Button>
      )}
      {order.status === 'SUBMITTED' && can('purchase:approve') && (
        <Button variant="primary" onClick={() => approve.mutate()} disabled={busy}>
          Approve
        </Button>
      )}
      {canReceive && (
        <Button variant="primary" onClick={() => setReceiving(true)} disabled={busy}>
          Receive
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
      <OrderDetailLayout<PurchaseOrderLine>
        backTo="/purchase-orders"
        backLabel="Purchase orders"
        number={order.number}
        status={order.status}
        subtitle={order.supplier?.name}
        actions={actions}
        notes={order.notes}
        fields={[
          { label: 'Supplier', value: order.supplier?.name ?? '—' },
          { label: 'Order date', value: date(order.orderDate) },
          { label: 'Expected', value: date(order.expectedDate) },
          { label: 'Approved', value: order.approvedAt ? dateTime(order.approvedAt) : '—' },
          { label: 'Total', value: money(order.total) },
        ]}
        lines={order.lines ?? []}
        priceHeader="Unit cost"
        price={(l) => l.unitCost}
        progressColumns={[
          { header: 'Received', render: (l) => `${qty(l.receivedQty)} / ${qty(l.quantity)}` },
        ]}
        totals={{ subtotal: order.subtotal, taxTotal: order.taxTotal, total: order.total }}
      />

      {editing && <OrderForm mode="purchase" initial={order} onClose={() => setEditing(false)} />}
      {receiving && <ReceiveModal order={order} onClose={() => setReceiving(false)} />}
      {cancelling && (
        <ConfirmModal
          title="Cancel purchase order"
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
