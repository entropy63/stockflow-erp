import { Prisma, PurchaseOrderStatus, MovementType } from '@prisma/client';
import { prisma } from '../../db';
import { NotFoundError, BusinessRuleError, ValidationError, ConflictError } from '../../domain/errors';
import { lockRow } from '../../lib/locks';
import { computeLineTotals, sumLineTotals } from '../../domain/pricing';
import { nextDocNumber } from '../../lib/document-number';
import { postMovements, type MovementInput } from '../inventory/inventory.engine';
import * as purchasingRepo from './purchasing.repository';
import type { PurchaseOrderFilters } from './purchasing.repository';
import type {
  CreatePurchaseOrderInput,
  UpdatePurchaseOrderInput,
  ReceiveInput,
} from './purchasing.schema';

type PoLineInput = CreatePurchaseOrderInput['lines'][number];

// Turn raw line inputs into persisted line rows (with computed money columns)
// plus the document-level totals.
function buildLines(lines: PoLineInput[]) {
  const rows = lines.map((l) => {
    const totals = computeLineTotals({
      quantity: l.quantity,
      unitPrice: l.unitCost,
      discountPct: l.discountPct,
      taxRate: l.taxRate,
    });
    return {
      productId: l.productId,
      quantity: new Prisma.Decimal(l.quantity),
      unitCost: new Prisma.Decimal(l.unitCost),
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

export async function listPurchaseOrders(filters: PurchaseOrderFilters) {
  const [orders, total] = await purchasingRepo.findMany(filters);
  return { orders, total };
}

export async function getPurchaseOrder(id: string) {
  const order = await purchasingRepo.findById(id);
  if (!order) {
    throw new NotFoundError('Purchase order', id);
  }
  return order;
}

export async function createPurchaseOrder(input: CreatePurchaseOrderInput, userId?: string) {
  const { rows, totals } = buildLines(input.lines);

  return prisma.$transaction(async (tx) => {
    const number = await nextDocNumber(tx, 'PO');
    return tx.purchaseOrder.create({
      data: {
        number,
        status: PurchaseOrderStatus.DRAFT,
        supplierId: input.supplierId,
        expectedDate: input.expectedDate,
        notes: input.notes,
        createdById: userId,
        subtotal: totals.subtotal,
        taxTotal: totals.taxTotal,
        total: totals.total,
        lines: { create: rows },
      },
      include: { lines: { include: { product: true } }, supplier: true },
    });
  });
}

export async function updatePurchaseOrder(id: string, input: UpdatePurchaseOrderInput) {
  const existing = await getPurchaseOrder(id);
  if (existing.status !== PurchaseOrderStatus.DRAFT) {
    throw new BusinessRuleError('Only draft purchase orders can be edited');
  }

  return prisma.$transaction(async (tx) => {
    await lockRow(tx, 'purchase_orders', id);
    const fresh = await tx.purchaseOrder.findUniqueOrThrow({ where: { id } });
    if (fresh.status !== PurchaseOrderStatus.DRAFT) {
      throw new ConflictError('This purchase order was changed by someone else. Refresh and try again.');
    }
    // Replace lines wholesale when provided, then recompute document totals.
    if (input.lines) {
      const { rows, totals } = buildLines(input.lines);
      await tx.purchaseOrderLine.deleteMany({ where: { purchaseOrderId: id } });
      await tx.purchaseOrder.update({
        where: { id },
        data: {
          subtotal: totals.subtotal,
          taxTotal: totals.taxTotal,
          total: totals.total,
          lines: { create: rows },
        },
      });
    }

    const header: Prisma.PurchaseOrderUpdateInput = {};
    if (input.supplierId !== undefined) header.supplier = { connect: { id: input.supplierId } };
    if (input.expectedDate !== undefined) header.expectedDate = input.expectedDate;
    if (input.notes !== undefined) header.notes = input.notes;
    if (Object.keys(header).length > 0) {
      await tx.purchaseOrder.update({ where: { id }, data: header });
    }

    return tx.purchaseOrder.findUniqueOrThrow({
      where: { id },
      include: { lines: { include: { product: true } }, supplier: true },
    });
  });
}

// Apply a status change only if the order is still in one of the expected
// statuses. If a concurrent request (e.g. a double click) changed it first,
// zero rows match and we report a conflict instead of applying it twice.
async function transition(
  id: string,
  from: PurchaseOrderStatus[],
  data: Prisma.PurchaseOrderUncheckedUpdateManyInput,
) {
  const { count } = await prisma.purchaseOrder.updateMany({
    where: { id, status: { in: from } },
    data,
  });
  if (count === 0) {
    throw new ConflictError('This purchase order was changed by someone else. Refresh and try again.');
  }
  return prisma.purchaseOrder.findUniqueOrThrow({
    where: { id },
    include: { lines: { include: { product: true } }, supplier: true },
  });
}

export async function submitPurchaseOrder(id: string) {
  const order = await getPurchaseOrder(id);
  if (order.status !== PurchaseOrderStatus.DRAFT) {
    throw new BusinessRuleError('Only draft purchase orders can be submitted');
  }
  return transition(id, [PurchaseOrderStatus.DRAFT], { status: PurchaseOrderStatus.SUBMITTED });
}

export async function approvePurchaseOrder(id: string, userId?: string) {
  const order = await getPurchaseOrder(id);
  if (order.status !== PurchaseOrderStatus.SUBMITTED) {
    throw new BusinessRuleError('Only submitted purchase orders can be approved');
  }
  return transition(id, [PurchaseOrderStatus.SUBMITTED], {
    status: PurchaseOrderStatus.APPROVED,
    approvedById: userId,
    approvedAt: new Date(),
  });
}

export async function cancelPurchaseOrder(id: string) {
  const order = await getPurchaseOrder(id);
  const cancellable: PurchaseOrderStatus[] = [
    PurchaseOrderStatus.DRAFT,
    PurchaseOrderStatus.SUBMITTED,
    PurchaseOrderStatus.APPROVED,
  ];
  if (!cancellable.includes(order.status)) {
    throw new BusinessRuleError(`A ${order.status} purchase order cannot be cancelled`);
  }
  return transition(id, cancellable, { status: PurchaseOrderStatus.CANCELLED });
}

// Receive goods against an approved PO. Creates a GoodsReceipt, bumps each PO
// line's receivedQty, posts PO_RECEIPT movements into the chosen warehouse, and
// advances the PO status — all in one transaction.
export async function receiveGoods(id: string, input: ReceiveInput, userId?: string) {
  return prisma.$transaction(async (tx) => {
    await lockRow(tx, 'purchase_orders', id);
    const po = await tx.purchaseOrder.findUnique({ where: { id }, include: { lines: true } });
    if (!po) {
      throw new NotFoundError('Purchase order', id);
    }
    if (
      po.status !== PurchaseOrderStatus.APPROVED &&
      po.status !== PurchaseOrderStatus.PARTIALLY_RECEIVED
    ) {
      throw new BusinessRuleError('Purchase order must be approved before receiving goods');
    }

    const lineById = new Map(po.lines.map((l) => [l.id, l]));

    // Validate every receipt line against the outstanding quantity first.
    for (const rl of input.lines) {
      const poLine = lineById.get(rl.purchaseOrderLineId);
      if (!poLine) {
        throw new ValidationError(
          `Purchase order line ${rl.purchaseOrderLineId} does not belong to this order`,
        );
      }
      const remaining = poLine.quantity.minus(poLine.receivedQty);
      if (new Prisma.Decimal(rl.quantity).greaterThan(remaining)) {
        throw new BusinessRuleError(
          `Cannot receive ${rl.quantity}; only ${remaining} remaining on that line`,
        );
      }
    }
    const number = await nextDocNumber(tx, 'GR');
    const receipt = await tx.goodsReceipt.create({
      data: {
        number,
        purchaseOrderId: id,
        warehouseId: input.warehouseId,
        receivedDate: input.receivedDate ?? new Date(),
        notes: input.notes,
        createdById: userId,
        lines: {
          create: input.lines.map((rl) => ({
            purchaseOrderLineId: rl.purchaseOrderLineId,
            productId: lineById.get(rl.purchaseOrderLineId)!.productId,
            quantity: new Prisma.Decimal(rl.quantity),
          })),
        },
      },
      include: { lines: true, warehouse: true },
    });

    for (const rl of input.lines) {
      await tx.purchaseOrderLine.update({
        where: { id: rl.purchaseOrderLineId },
        data: { receivedQty: { increment: rl.quantity } },
      });
    }

    const movements: MovementInput[] = input.lines.map((rl) => {
      const poLine = lineById.get(rl.purchaseOrderLineId)!;
      return {
        productId: poLine.productId,
        warehouseId: input.warehouseId,
        type: MovementType.PO_RECEIPT,
        quantity: rl.quantity,
        unitCost: poLine.unitCost,
        referenceType: 'GOODS_RECEIPT',
        referenceId: receipt.id,
        createdById: userId,
      };
    });
    await postMovements(tx, movements);

    // Advance status based on the fresh received quantities.
    const lines = await tx.purchaseOrderLine.findMany({ where: { purchaseOrderId: id } });
    const fullyReceived = lines.every((l) => l.receivedQty.greaterThanOrEqualTo(l.quantity));
    const status = fullyReceived
      ? PurchaseOrderStatus.RECEIVED
      : PurchaseOrderStatus.PARTIALLY_RECEIVED;
    await tx.purchaseOrder.update({ where: { id }, data: { status } });

    return receipt;
  });
}
