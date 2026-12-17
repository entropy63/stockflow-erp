import { Prisma, type PurchaseOrderStatus } from '@prisma/client';
import { prisma } from '../../db';

// Reads and simple list/detail queries. The transactional workflows (create,
// receive, status changes) are orchestrated in the service so the document,
// its lines, and the resulting stock movements share one transaction.

export interface PurchaseOrderFilters {
  status?: PurchaseOrderStatus;
  supplierId?: string;
  search?: string;
  from?: Date;
  to?: Date;
  skip: number;
  take: number;
}

const detailInclude = {
  supplier: true,
  createdBy: { select: { id: true, name: true, email: true } },
  approvedBy: { select: { id: true, name: true, email: true } },
  lines: { include: { product: true } },
  receipts: {
    include: { warehouse: true, lines: true },
    orderBy: { createdAt: 'desc' as const },
  },
} satisfies Prisma.PurchaseOrderInclude;

export function findMany(filters: PurchaseOrderFilters) {
  const where: Prisma.PurchaseOrderWhereInput = {};
  if (filters.status) where.status = filters.status;
  if (filters.supplierId) where.supplierId = filters.supplierId;
  // Free-text search on the document number or the partner's name.
  if (filters.search) {
    where.OR = [
      { number: { contains: filters.search, mode: 'insensitive' } },
      { supplier: { name: { contains: filters.search, mode: 'insensitive' } } },
    ];
  }
  if (filters.from || filters.to) {
    where.createdAt = { gte: filters.from, lte: filters.to };
  }

  return prisma.$transaction([
    prisma.purchaseOrder.findMany({
      where,
      skip: filters.skip,
      take: filters.take,
      orderBy: { createdAt: 'desc' },
      include: {
        supplier: true,
        _count: { select: { lines: true, receipts: true } },
      },
    }),
    prisma.purchaseOrder.count({ where }),
  ]);
}

export function findById(id: string) {
  return prisma.purchaseOrder.findUnique({
    where: { id },
    include: detailInclude,
  });
}
