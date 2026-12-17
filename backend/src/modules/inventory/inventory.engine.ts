import { Prisma, MovementType } from '@prisma/client';
import { BusinessRuleError } from '../../domain/errors';

// The single choke point for ALL stock changes. Callers pass POSITIVE
// magnitudes plus a MovementType; the engine derives the sign, appends the
// ledger row, and moves the balance in the SAME transaction. Nothing else in
// the codebase is allowed to write stock_movements or inventory_balances.

export interface MovementInput {
  productId: string;
  warehouseId: string;
  type: MovementType;
  quantity: Prisma.Decimal | number | string; // positive magnitude
  unitCost?: Prisma.Decimal | number | string;
  referenceType: string;
  referenceId: string;
  note?: string;
  createdById?: string;
}

// Which movement types add stock (+1) vs remove it (-1).
const INBOUND: ReadonlySet<MovementType> = new Set([
  MovementType.PO_RECEIPT,
  MovementType.ADJUSTMENT_IN,
  MovementType.TRANSFER_IN,
]);

export function directionOf(type: MovementType): 1 | -1 {
  return INBOUND.has(type) ? 1 : -1;
}

/**
 * Apply a batch of movements atomically. MUST be called inside a Prisma
 * transaction (`prisma.$transaction(async (tx) => ...)`) so the ledger insert
 * and the balance update either both commit or both roll back.
 *
 * Rejects any movement that would drive a balance below zero — small-business
 * inventory can't go negative.
 */
export async function postMovements(
  tx: Prisma.TransactionClient,
  movements: MovementInput[],
): Promise<void> {
  for (const m of movements) {
    const magnitude = new Prisma.Decimal(m.quantity);
    if (magnitude.lessThanOrEqualTo(0)) {
      throw new BusinessRuleError('Movement quantity must be greater than zero');
    }

    const signed = magnitude.times(directionOf(m.type));

    await tx.stockMovement.create({
      data: {
        productId: m.productId,
        warehouseId: m.warehouseId,
        type: m.type,
        quantity: signed,
        unitCost: m.unitCost !== undefined ? new Prisma.Decimal(m.unitCost) : new Prisma.Decimal(0),
        referenceType: m.referenceType,
        referenceId: m.referenceId,
        note: m.note,
        createdById: m.createdById,
      },
    });

    const balance = await tx.inventoryBalance.upsert({
      where: {
        productId_warehouseId: { productId: m.productId, warehouseId: m.warehouseId },
      },
      create: {
        productId: m.productId,
        warehouseId: m.warehouseId,
        quantity: signed,
      },
      update: {
        quantity: { increment: signed },
      },
    });

    if (balance.quantity.lessThan(0)) {
      throw new BusinessRuleError(
        `Insufficient stock for product ${m.productId} in warehouse ${m.warehouseId}`,
      );
    }
  }
}
