import { SalesOrderStatus, InvoiceStatus } from '@prisma/client';
import { prisma } from '../../db';
import { NotFoundError, BusinessRuleError, ConflictError } from '../../domain/errors';
import { lockRow } from '../../lib/locks';
import * as invoicesRepo from './invoices.repository';
import type { InvoiceFilters } from './invoices.repository';

export async function listInvoices(filters: InvoiceFilters) {
  const [invoices, total] = await invoicesRepo.findMany(filters);
  return { invoices, total };
}

export async function getInvoice(id: string) {
  const invoice = await invoicesRepo.findById(id);
  if (!invoice) {
    throw new NotFoundError('Invoice', id);
  }
  return invoice;
}

export async function payInvoice(id: string) {
  const invoice = await getInvoice(id);
  if (invoice.status !== InvoiceStatus.ISSUED) {
    throw new BusinessRuleError(`Only issued invoices can be marked paid (current: ${invoice.status})`);
  }
  const { count } = await prisma.invoice.updateMany({
    where: { id, status: InvoiceStatus.ISSUED },
    data: { status: InvoiceStatus.PAID },
  });
  if (count === 0) {
    throw new ConflictError('This invoice was changed by someone else. Refresh and try again.');
  }
  return prisma.invoice.findUniqueOrThrow({
    where: { id },
    include: { lines: true, salesOrder: { include: { customer: true } } },
  });
}

// Voiding reverses the invoiced quantities it added, so the underlying SO can be
// re-invoiced. If that SO had reached INVOICED, it steps back to a shipped state.
export async function voidInvoice(id: string) {
  return prisma.$transaction(async (tx) => {
    await lockRow(tx, 'invoices', id);
    const invoice = await tx.invoice.findUnique({ where: { id }, include: { lines: true } });
    if (!invoice) {
      throw new NotFoundError('Invoice', id);
    }
    if (invoice.status === InvoiceStatus.VOID) {
      throw new BusinessRuleError('Invoice is already void');
    }
    if (invoice.status === InvoiceStatus.PAID) {
      throw new BusinessRuleError('A paid invoice cannot be voided');
    }

    // Also lock the sales order: voiding changes its invoiced quantities.
    await lockRow(tx, 'sales_orders', invoice.salesOrderId);

    for (const line of invoice.lines) {
      await tx.salesOrderLine.update({
        where: { id: line.salesOrderLineId },
        data: { invoicedQty: { decrement: line.quantity } },
      });
    }

    const updated = await tx.invoice.update({
      where: { id },
      data: { status: InvoiceStatus.VOID },
      include: { lines: true, salesOrder: { include: { customer: true } } },
    });

    const so = await tx.salesOrder.findUnique({
      where: { id: invoice.salesOrderId },
      include: { lines: true },
    });
    if (so && so.status === SalesOrderStatus.INVOICED) {
      const fullyShipped = so.lines.every((l) => l.shippedQty.greaterThanOrEqualTo(l.quantity));
      await tx.salesOrder.update({
        where: { id: so.id },
        data: {
          status: fullyShipped
            ? SalesOrderStatus.SHIPPED
            : SalesOrderStatus.PARTIALLY_SHIPPED,
        },
      });
    }

    return updated;
  });
}
