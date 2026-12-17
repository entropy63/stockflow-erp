import { MovementType } from '@prisma/client';
import { prisma } from '../../db';
import { docNumber } from '../../lib/document-number';
import { postMovements, type MovementInput } from './inventory.engine';
import * as inventoryRepo from './inventory.repository';
import type { BalanceFilters, MovementFilters } from './inventory.repository';
import type { CreateAdjustmentInput, CreateTransferInput } from './inventory.schema';

export async function listBalances(filters: BalanceFilters) {
  const [balances, total] = await inventoryRepo.findBalances(filters);
  return { balances, total };
}

export async function listMovements(filters: MovementFilters) {
  const [movements, total] = await inventoryRepo.findMovements(filters);
  return { movements, total };
}

// A stock adjustment writes one signed movement per line. The document row and
// all its movements commit together, so a mid-batch failure (e.g. an OUT line
// that would go negative) rolls back the entire adjustment.
export async function createAdjustment(input: CreateAdjustmentInput, userId?: string) {
  return prisma.$transaction(async (tx) => {
    const seq = (await tx.stockAdjustment.count()) + 1;

    const adjustment = await tx.stockAdjustment.create({
      data: {
        number: docNumber('ADJ', seq),
        warehouseId: input.warehouseId,
        reason: input.reason,
        notes: input.notes,
        createdById: userId,
        lines: {
          create: input.lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
        },
      },
      include: { lines: true },
    });

    const movements: MovementInput[] = input.lines.map((l) => ({
      productId: l.productId,
      warehouseId: input.warehouseId,
      type: l.quantity > 0 ? MovementType.ADJUSTMENT_IN : MovementType.ADJUSTMENT_OUT,
      quantity: Math.abs(l.quantity),
      referenceType: 'ADJUSTMENT',
      referenceId: adjustment.id,
      createdById: userId,
    }));

    await postMovements(tx, movements);
    return adjustment;
  });
}

// A transfer is two movements per line: TRANSFER_OUT of the source (checked for
// sufficient stock by the engine) and TRANSFER_IN to the destination.
export async function createTransfer(input: CreateTransferInput, userId?: string) {
  return prisma.$transaction(async (tx) => {
    const seq = (await tx.stockTransfer.count()) + 1;

    const transfer = await tx.stockTransfer.create({
      data: {
        number: docNumber('TRF', seq),
        fromWarehouseId: input.fromWarehouseId,
        toWarehouseId: input.toWarehouseId,
        notes: input.notes,
        createdById: userId,
        lines: {
          create: input.lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
        },
      },
      include: { lines: true },
    });

    const movements: MovementInput[] = [];
    for (const l of input.lines) {
      movements.push({
        productId: l.productId,
        warehouseId: input.fromWarehouseId,
        type: MovementType.TRANSFER_OUT,
        quantity: l.quantity,
        referenceType: 'TRANSFER',
        referenceId: transfer.id,
        createdById: userId,
      });
      movements.push({
        productId: l.productId,
        warehouseId: input.toWarehouseId,
        type: MovementType.TRANSFER_IN,
        quantity: l.quantity,
        referenceType: 'TRANSFER',
        referenceId: transfer.id,
        createdById: userId,
      });
    }

    await postMovements(tx, movements);
    return transfer;
  });
}
