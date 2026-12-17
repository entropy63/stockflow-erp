import { Prisma, type InvoiceStatus } from '@prisma/client';
import { prisma } from '../../db';

export interface InvoiceFilters {
  status?: InvoiceStatus;
  salesOrderId?: string;
  skip: number;
  take: number;
}

export function findMany(filters: InvoiceFilters) {
  const where: Prisma.InvoiceWhereInput = {};
  if (filters.status) where.status = filters.status;
  if (filters.salesOrderId) where.salesOrderId = filters.salesOrderId;

  return prisma.$transaction([
    prisma.invoice.findMany({
      where,
      skip: filters.skip,
      take: filters.take,
      orderBy: { createdAt: 'desc' },
      include: {
        salesOrder: { include: { customer: true } },
      },
    }),
    prisma.invoice.count({ where }),
  ]);
}

export function findById(id: string) {
  return prisma.invoice.findUnique({
    where: { id },
    include: {
      salesOrder: { include: { customer: true } },
      lines: { include: { product: true } },
    },
  });
}
