import { Prisma } from '@prisma/client';
import { prisma } from '../../db';

export interface BalanceFilters {
  warehouseId?: string;
  productId?: string;
  skip: number;
  take: number;
}

export function findBalances(filters: BalanceFilters) {
  const where: Prisma.InventoryBalanceWhereInput = {};
  if (filters.warehouseId) where.warehouseId = filters.warehouseId;
  if (filters.productId) where.productId = filters.productId;

  return prisma.$transaction([
    prisma.inventoryBalance.findMany({
      where,
      skip: filters.skip,
      take: filters.take,
      orderBy: [{ product: { name: 'asc' } }],
      include: { product: true, warehouse: true },
    }),
    prisma.inventoryBalance.count({ where }),
  ]);
}

export interface MovementFilters {
  warehouseId?: string;
  productId?: string;
  skip: number;
  take: number;
}

export function findMovements(filters: MovementFilters) {
  const where: Prisma.StockMovementWhereInput = {};
  if (filters.warehouseId) where.warehouseId = filters.warehouseId;
  if (filters.productId) where.productId = filters.productId;

  return prisma.$transaction([
    prisma.stockMovement.findMany({
      where,
      skip: filters.skip,
      take: filters.take,
      orderBy: { createdAt: 'desc' },
      include: { product: true, warehouse: true },
    }),
    prisma.stockMovement.count({ where }),
  ]);
}
