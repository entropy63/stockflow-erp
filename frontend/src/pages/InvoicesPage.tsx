import { useCallback, useState } from 'react';
import { ListFilters } from '../components/ListFilters';
import { EMPTY_FILTERS, filtersToQuery, hasFilters, type ListFilterValues } from '../lib/listFilters';
import type { Query } from '../lib/api';
import { api } from '../lib/api';
import { useList, useOne, useAction } from '../lib/useResource';
import { useAuth } from '../auth/AuthContext';
import {
  PageHeader,
  Card,
  Button,
  Spinner,
  ErrorState,
  EmptyState,
  StatusBadge,
  Pagination,
} from '../components/ui';
import { Modal, ConfirmModal } from '../components/Modal';
import { money, qty, date } from '../lib/format';
import type { Invoice, InvoiceStatus } from '../types';

const STATUSES: InvoiceStatus[] = ['DRAFT', 'ISSUED', 'PAID', 'VOID'];
const INVALIDATE = ['invoices', 'invoice', 'dashboard'];

function InvoiceDetailModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { can } = useAuth();
  const { data: invoice, isLoading, isError, error } = useOne<Invoice>(
    'invoice',
    `/invoices/${id}`,
    'invoice',
  );
  const [confirmVoid, setConfirmVoid] = useState(false);

  const pay = useAction<void>(() => api.post(`/invoices/${id}/pay`, {}), {
    invalidate: INVALIDATE,
    success: 'Invoice marked paid',
  });
  const voidInvoice = useAction<void>(() => api.post(`/invoices/${id}/void`, {}), {
    invalidate: INVALIDATE,
    success: 'Invoice voided',
  });

  const canManage = can('sales:invoice');
  const canPay = canManage && invoice?.status === 'ISSUED';
  const canVoid = canManage && (invoice?.status === 'ISSUED' || invoice?.status === 'DRAFT');
  const busy = pay.isPending || voidInvoice.isPending;

  return (
    <Modal
      title={invoice ? `Invoice ${invoice.number}` : 'Invoice'}
      onClose={onClose}
      wide
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            Close
          </Button>
          {invoice && (
            <Button onClick={() => window.open(`/invoices/${id}/print`, '_blank', 'noopener')}>
              Print / PDF
            </Button>
          )}
          {canVoid && (
            <Button variant="danger" onClick={() => setConfirmVoid(true)} disabled={busy}>
              Void
            </Button>
          )}
          {canPay && (
            <Button variant="primary" onClick={() => pay.mutate()} disabled={busy}>
              Mark paid
            </Button>
          )}
        </>
      }
    >
      {isLoading ? (
        <Spinner center />
      ) : isError || !invoice ? (
        <ErrorState message={error instanceof Error ? error.message : 'Invoice not found'} />
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
            <StatusBadge status={invoice.status} />
            <span className="muted">
              for order {invoice.salesOrder?.number ?? '—'}
            </span>
          </div>

          <div className="detail-grid" style={{ marginBottom: 22 }}>
            <div>
              <div className="detail-item__label">Sales order</div>
              <div className="detail-item__value">{invoice.salesOrder?.number ?? '—'}</div>
            </div>
            <div>
              <div className="detail-item__label">Customer</div>
              <div className="detail-item__value">{invoice.salesOrder?.customer?.name ?? '—'}</div>
            </div>
            <div>
              <div className="detail-item__label">Issued</div>
              <div className="detail-item__value">{date(invoice.issueDate)}</div>
            </div>
            <div>
              <div className="detail-item__label">Due</div>
              <div className="detail-item__value">{date(invoice.dueDate)}</div>
            </div>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="num">Qty</th>
                  <th className="num">Unit price</th>
                  <th className="num">Disc</th>
                  <th className="num">Tax</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {(invoice.lines ?? []).map((l) => (
                  <tr key={l.id}>
                    <td>
                      <span className="mono">{l.product?.sku}</span> {l.product?.name}
                    </td>
                    <td className="num">{qty(l.quantity)}</td>
                    <td className="num">{money(l.unitPrice)}</td>
                    <td className="num">{Number(l.discountPct)}%</td>
                    <td className="num">{Number(l.taxRate)}%</td>
                    <td className="num">{money(l.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="totals" style={{ marginTop: 18 }}>
            <div className="totals__row">
              <span className="muted">Subtotal</span>
              <span>{money(invoice.subtotal)}</span>
            </div>
            <div className="totals__row">
              <span className="muted">Tax</span>
              <span>{money(invoice.taxTotal)}</span>
            </div>
            <div className="totals__row totals__row--grand">
              <span>Total</span>
              <span>{money(invoice.total)}</span>
            </div>
          </div>

          {invoice.notes && (
            <p className="muted" style={{ marginTop: 18, marginBottom: 0 }}>
              {invoice.notes}
            </p>
          )}
        </>
      )}

      {confirmVoid && (
        <ConfirmModal
          title="Void invoice"
          message={
            <>
              Void <strong>{invoice?.number}</strong>? This can't be undone.
            </>
          }
          confirmLabel="Void invoice"
          danger
          busy={voidInvoice.isPending}
          onConfirm={async () => {
            await voidInvoice.mutateAsync();
            setConfirmVoid(false);
            onClose();
          }}
          onClose={() => setConfirmVoid(false)}
        />
      )}
    </Modal>
  );
}

export function InvoicesPage() {
  const [page, setPage] = useState(1);
  const [filters, setFiltersState] = useState<ListFilterValues>(EMPTY_FILTERS);
  const setFilters = useCallback((next: ListFilterValues) => setFiltersState(next), []);
  const [selected, setSelected] = useState<string | null>(null);

  const query: Query = { page, pageSize: 20, ...filtersToQuery(filters) };

  const { data, isLoading, isError, error } = useList<Invoice>('invoices', '/invoices', query);

  return (
    <div>
      <PageHeader title="Invoices" subtitle="Bill customers and track payment" />

      <ListFilters
        value={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        statuses={STATUSES}
        searchPlaceholder="Search by number or customer…"
      />

      <Card>
        {isLoading ? (
          <Spinner center />
        ) : isError ? (
          <ErrorState message={error instanceof Error ? error.message : 'Failed to load'} />
        ) : !data || data.data.length === 0 ? (
          <EmptyState
            title="No invoices yet"
            message={hasFilters(filters) ? 'No invoices match these filters.' : 'Invoices are created from shipped sales orders.'}
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Number</th>
                    <th>Customer</th>
                    <th>Sales order</th>
                    <th>Status</th>
                    <th>Issued</th>
                    <th>Due</th>
                    <th className="num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((inv) => (
                    <tr key={inv.id} className="clickable" onClick={() => setSelected(inv.id)}>
                      <td className="mono">
                        <span className="link">{inv.number}</span>
                      </td>
                      <td>{inv.salesOrder?.customer?.name ?? '—'}</td>
                      <td className="mono">{inv.salesOrder?.number ?? '—'}</td>
                      <td>
                        <StatusBadge status={inv.status} />
                      </td>
                      <td className="nowrap">{date(inv.issueDate)}</td>
                      <td className="nowrap">{date(inv.dueDate)}</td>
                      <td className="num">{money(inv.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              total={data.meta.total}
              onChange={setPage}
            />
          </>
        )}
      </Card>

      {selected && <InvoiceDetailModal id={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
