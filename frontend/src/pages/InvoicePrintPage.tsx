import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useOne } from '../lib/useResource';
import { Button, Spinner, ErrorState } from '../components/ui';
import { money, qty, date, humanize } from '../lib/format';
import type { Invoice } from '../types';

// A clean, print-ready invoice. Opens in its own tab without the app chrome;
// "Print / Save as PDF" uses the browser's print dialog (choose "Save as PDF").
export function InvoicePrintPage() {
  const { id = '' } = useParams();
  const { data: invoice, isLoading, isError, error } = useOne<Invoice>('invoice', `/invoices/${id}`, 'invoice');

  useEffect(() => {
    if (invoice) document.title = `Invoice ${invoice.number}`;
  }, [invoice]);

  if (isLoading) return <Spinner center />;
  if (isError || !invoice)
    return <ErrorState message={error instanceof Error ? error.message : 'Invoice not found'} />;

  const customer = invoice.salesOrder?.customer;

  return (
    <>
      <div className="print-toolbar no-print">
        <Button onClick={() => window.close()}>Close</Button>
        <Button variant="primary" onClick={() => window.print()}>
          Print / Save as PDF
        </Button>
      </div>

      <article className="print-page">
        <header className="print-head">
          <div>
            <h1>Invoice</h1>
            <div className="muted">StockFlow</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div>
              <strong>{invoice.number}</strong>
            </div>
            <div>Status: {humanize(invoice.status)}</div>
            <div>Issued: {date(invoice.issueDate)}</div>
            <div>Due: {date(invoice.dueDate)}</div>
          </div>
        </header>

        <section className="print-parties">
          <div>
            <div className="print-label">Bill to</div>
            <div>
              <strong>{customer?.name ?? '—'}</strong>
            </div>
            {customer?.address && <div>{customer.address}</div>}
            {customer?.email && <div>{customer.email}</div>}
            {customer?.phone && <div>{customer.phone}</div>}
            {customer?.taxNumber && <div>Tax no. {customer.taxNumber}</div>}
          </div>
          <div>
            <div className="print-label">Reference</div>
            <div>Sales order {invoice.salesOrder?.number ?? '—'}</div>
          </div>
        </section>

        <table className="print-table">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Description</th>
              <th className="num">Qty</th>
              <th className="num">Unit price</th>
              <th className="num">Disc</th>
              <th className="num">Tax</th>
              <th className="num">Amount</th>
            </tr>
          </thead>
          <tbody>
            {(invoice.lines ?? []).map((l) => (
              <tr key={l.id}>
                <td>{l.product?.sku}</td>
                <td>{l.product?.name}</td>
                <td className="num">{qty(l.quantity)}</td>
                <td className="num">{money(l.unitPrice)}</td>
                <td className="num">{Number(l.discountPct)}%</td>
                <td className="num">{Number(l.taxRate)}%</td>
                <td className="num">{money(l.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="print-totals">
          <div>
            <span>Subtotal</span>
            <span>{money(invoice.subtotal)}</span>
          </div>
          <div>
            <span>Tax</span>
            <span>{money(invoice.taxTotal)}</span>
          </div>
          <div className="grand">
            <span>Total due</span>
            <span>{money(invoice.total)}</span>
          </div>
        </div>

        {invoice.notes && <p style={{ marginTop: 28 }}>{invoice.notes}</p>}
      </article>
    </>
  );
}
