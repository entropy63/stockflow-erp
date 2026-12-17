import { Prisma } from '@prisma/client';

// Tables whose rows we lock to serialize state changes on a document.
const LOCKABLE = new Set([
  'purchase_orders',
  'sales_orders',
  'invoices',
]);

/**
 * Take a row lock (SELECT ... FOR UPDATE) on a document inside a transaction.
 * A second request for the same document (e.g. a double-clicked "Ship") waits
 * here until the first commits, then re-reads fresh state and fails its own
 * status check instead of applying the change twice.
 */
export async function lockRow(
  tx: Prisma.TransactionClient,
  table: 'purchase_orders' | 'sales_orders' | 'invoices',
  id: string,
): Promise<void> {
  if (!LOCKABLE.has(table)) throw new Error(`Table ${table} is not lockable`);
  await tx.$queryRaw`SELECT id FROM ${Prisma.raw(`"${table}"`)} WHERE id = ${id} FOR UPDATE`;
}
