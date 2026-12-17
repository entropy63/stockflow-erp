import { Prisma, SalesOrderStatus, InvoiceStatus, MovementType } from '@prisma/client';
import { prisma } from '../../db';
import { NotFoundError, BusinessRuleError, ValidationError, ConflictError } from '../../domain/errors';
import { lockRow } from '../../lib/locks';
import { computeLineTotals, sumLineTotals } from '../../domain/pricing';
import { nextDocNumber } from '../../lib/document-number';
import { postMovements, type MovementInput } from '../inventory/inventory.engine';
import * as salesRepo from './sales.repository';
import type { SalesOrderFilters } from './sales.repository';
import type {
  CreateSalesOrderInput,
  UpdateSalesOrderInput,
  ShipInput,
  CreateInvoiceInput,
} from './sales.schema';

type SoLineInput = CreateSalesOrderInput['lines'][number];

function buildLines(lines: SoLineInput[]) {
  const rows = lines.map((l) => {
    const totals = computeLineTotals({
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      discountPct: l.discountPct,
      taxRate: l.taxRate,
    });
    return {
      productId: l.productId,
      quantity: new Prisma.Decimal(l.quantity),
      unitPrice: new Prisma.Decimal(l.unitPrice),
      discountPct: new Prisma.Decimal(l.discountPct ?? 0),
      taxRate: new Prisma.Decimal(l.taxRate ?? 0),
      lineSubtotal: totals.lineSubtotal,
      taxAmount: totals.taxAmount,
      lineTotal: totals.lineTotal,
    };
  });
  const totals = sumLineTotals(rows);
  return { rows, totals };
}

export async function listSalesOrders(filters: SalesOrderFilters) {
  const [orders, total] = await salesRepo.findMany(filters);
  return { orders, total };
}

export async function getSalesOrder(id: string) {
  const order = await salesRepo.findById(id);
  if (!order) {
    throw new NotFoundError('Sales order', id);
  }
  return order;
}

export async function createSalesOrder(input: CreateSalesOrderInput, userId?: string) {
  const { rows, totals } = buildLines(input.lines);

  return prisma.$transaction(async (tx) => {
    const number = await nextDocNumber(tx, 'SO');
    return tx.salesOrder.create({
      data: {
        number,
        status: SalesOrderStatus.DRAFT,
        customerId: input.customerId,
        notes: input.notes,
        createdById: userId,
        subtotal: totals.subtotal,
        taxTotal: totals.taxTotal,
        total: totals.total,
        lines: { create: rows },
      },
      include: { lines: { include: { product: true } }, customer: true },
    });
  });
}

export async function updateSalesOrder(id: string, input: UpdateSalesOrderInput) {
  const existing = await getSalesOrder(id);
  if (existing.status !== SalesOrderStatus.DRAFT) {
    throw new BusinessRuleError('Only draft sales orders can be edited');
  }

  return prisma.$transaction(async (tx) => {
    await lockRow(tx, 'sales_orders', id);
    const fresh = await tx.salesOrder.findUniqueOrThrow({ where: { id } });
    if (fresh.status !== SalesOrderStatus.DRAFT) {
      throw new ConflictError('This sales order was changed by someone else. Refresh and try again.');
    }
    if (input.lines) {
      const { rows, totals } = buildLines(input.lines);
      await tx.salesOrderLine.deleteMany({ where: { salesOrderId: id } });
      await tx.salesOrder.update({
        where: { id },
        data: {
          subtotal: totals.subtotal,
          taxTotal: totals.taxTotal,
          total: totals.total,
          lines: { create: rows },
        },
      });
    }

    const header: Prisma.SalesOrderUpdateInput = {};
    if (input.customerId !== undefined) header.customer = { connect: { id: input.customerId } };
    if (input.notes !== undefined) header.notes = input.notes;
    if (Object.keys(header).length > 0) {
      await tx.salesOrder.update({ where: { id }, data: header });
    }

    return tx.salesOrder.findUniqueOrThrow({
      where: { id },
      include: { lines: { include: { product: true } }, customer: true },
    });
  });
}

// Apply a status change only if the order is still in an expected status, so a
// concurrent request can't apply the same change twice.
async function transition(
  id: string,
  from: SalesOrderStatus[],
  data: Prisma.SalesOrderUncheckedUpdateManyInput,
) {
  const { count } = await prisma.salesOrder.updateMany({ where: { id, status: { in: from } }, data });
  if (count === 0) {
    throw new ConflictError('This sales order was changed by someone else. Refresh and try again.');
  }
  return prisma.salesOrder.findUniqueOrThrow({
    where: { id },
    include: { lines: { include: { product: true } }, customer: true },
  });
}

export async function confirmSalesOrder(id: string) {
  const order = await getSalesOrder(id);
  if (order.status !== SalesOrderStatus.DRAFT) {
    throw new BusinessRuleError('Only draft sales orders can be confirmed');
  }
  return transition(id, [SalesOrderStatus.DRAFT], { status: SalesOrderStatus.CONFIRMED });
}

export async function cancelSalesOrder(id: string) {
  const order = await getSalesOrder(id);
  const cancellable: SalesOrderStatus[] = [SalesOrderStatus.DRAFT, SalesOrderStatus.CONFIRMED];
  if (!cancellable.includes(order.status)) {
    throw new BusinessRuleError(
      `A ${order.status} sales order cannot be cancelled once goods have shipped`,
    );
  }
  return transition(id, cancellable, { status: SalesOrderStatus.CANCELLED });
}

// Ship goods against a confirmed SO. Creates a Shipment, bumps shippedQty, posts
// SALE_ISSUE movements out of the warehouse (the engine rejects overselling),
// and advances the SO status — all atomically.
export async function shipGoods(id: string, input: ShipInput, userId?: string) {
  return prisma.$transaction(async (tx) => {
    await lockRow(tx, 'sales_orders', id);
    const so = await tx.salesOrder.findUnique({ where: { id }, include: { lines: true } });
    if (!so) {
      throw new NotFoundError('Sales order', id);
    }
    if (
      so.status !== SalesOrderStatus.CONFIRMED &&
      so.status !== SalesOrderStatus.PARTIALLY_SHIPPED
    ) {
      throw new BusinessRuleError('Sales order must be confirmed before shipping');
    }

    const lineById = new Map(so.lines.map((l) => [l.id, l]));

    for (const sl of input.lines) {
      const soLine = lineById.get(sl.salesOrderLineId);
      if (!soLine) {
        throw new ValidationError(
          `Sales order line ${sl.salesOrderLineId} does not belong to this order`,
        );
      }
      const remaining = soLine.quantity.minus(soLine.shippedQty);
      if (new Prisma.Decimal(sl.quantity).greaterThan(remaining)) {
        throw new BusinessRuleError(
          `Cannot ship ${sl.quantity}; only ${remaining} remaining on that line`,
        );
      }
    }
    const number = await nextDocNumber(tx, 'SH');
    const shipment = await tx.shipment.create({
      data: {
        number,
        salesOrderId: id,
        warehouseId: input.warehouseId,
        shippedDate: input.shippedDate ?? new Date(),
        notes: input.notes,
        createdById: userId,
        lines: {
          create: input.lines.map((sl) => ({
            salesOrderLineId: sl.salesOrderLineId,
            productId: lineById.get(sl.salesOrderLineId)!.productId,
            quantity: new Prisma.Decimal(sl.quantity),
          })),
        },
      },
      include: { lines: true, warehouse: true },
    });

    for (const sl of input.lines) {
      await tx.salesOrderLine.update({
        where: { id: sl.salesOrderLineId },
        data: { shippedQty: { increment: sl.quantity } },
      });
    }

    const movements: MovementInput[] = input.lines.map((sl) => {
      const soLine = lineById.get(sl.salesOrderLineId)!;
      return {
        productId: soLine.productId,
        warehouseId: input.warehouseId,
        type: MovementType.SALE_ISSUE,
        quantity: sl.quantity,
        referenceType: 'SHIPMENT',
        referenceId: shipment.id,
        createdById: userId,
      };
    });
    await postMovements(tx, movements);

    const lines = await tx.salesOrderLine.findMany({ where: { salesOrderId: id } });
    const fullyShipped = lines.every((l) => l.shippedQty.greaterThanOrEqualTo(l.quantity));
    const status = fullyShipped
      ? SalesOrderStatus.SHIPPED
      : SalesOrderStatus.PARTIALLY_SHIPPED;
    await tx.salesOrder.update({ where: { id }, data: { status } });

    return shipment;
  });
}

// Invoice the shipped-but-not-yet-invoiced quantities. No stock effect. When
// every ordered unit has been invoiced, the SO moves to INVOICED.
export async function createInvoice(id: string, input: CreateInvoiceInput, userId?: string) {
  return prisma.$transaction(async (tx) => {
    await lockRow(tx, 'sales_orders', id);
    const so = await tx.salesOrder.findUnique({ where: { id }, include: { lines: true } });
    if (!so) {
      throw new NotFoundError('Sales order', id);
    }
    if (so.status === SalesOrderStatus.DRAFT || so.status === SalesOrderStatus.CANCELLED) {
      throw new BusinessRuleError('Sales order must be confirmed before invoicing');
    }

    const invoiceLines = so.lines
      .map((l) => {
        const outstanding = l.shippedQty.minus(l.invoicedQty);
        if (outstanding.lessThanOrEqualTo(0)) {
          return null;
        }
        const totals = computeLineTotals({
          quantity: outstanding,
          unitPrice: l.unitPrice,
          discountPct: l.discountPct,
          taxRate: l.taxRate,
        });
        return {
          salesOrderLineId: l.id,
          productId: l.productId,
          quantity: outstanding,
          unitPrice: l.unitPrice,
          discountPct: l.discountPct,
          taxRate: l.taxRate,
          lineSubtotal: totals.lineSubtotal,
          taxAmount: totals.taxAmount,
          lineTotal: totals.lineTotal,
        };
      })
      .filter((l): l is NonNullable<typeof l> => l !== null);

    if (invoiceLines.length === 0) {
      throw new BusinessRuleError('Nothing to invoice: no shipped, uninvoiced quantities');
    }

    const totals = sumLineTotals(invoiceLines);
    const number = await nextDocNumber(tx, 'INV');
    const invoice = await tx.invoice.create({
      data: {
        number,
        salesOrderId: id,
        status: InvoiceStatus.ISSUED,
        issueDate: new Date(),
        dueDate: input.dueDate,
        notes: input.notes,
        createdById: userId,
        subtotal: totals.subtotal,
        taxTotal: totals.taxTotal,
        total: totals.total,
        lines: { create: invoiceLines },
      },
      include: { lines: true },
    });

    for (const il of invoiceLines) {
      await tx.salesOrderLine.update({
        where: { id: il.salesOrderLineId },
        data: { invoicedQty: { increment: il.quantity } },
      });
    }

    const lines = await tx.salesOrderLine.findMany({ where: { salesOrderId: id } });
    const fullyInvoiced = lines.every((l) => l.invoicedQty.greaterThanOrEqualTo(l.quantity));
    if (fullyInvoiced) {
      await tx.salesOrder.update({ where: { id }, data: { status: SalesOrderStatus.INVOICED } });
    }

    return invoice;
  });
}
