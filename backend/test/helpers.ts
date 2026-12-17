import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/db';
import { resetLoginThrottle } from '../src/lib/login-throttle';

export const app = createApp();
export const PASSWORD = 'Password123!';
export { prisma };

// A signed-in client: carries the session cookie and the CSRF header.
export async function signIn(email: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`login failed for ${email}: ${res.status}`);
  agent.set('X-Requested-With', 'stockflow');
  return agent;
}

export function resetThrottle() {
  resetLoginThrottle();
}

export async function balanceOf(productId: string, warehouseId: string) {
  const b = await prisma.inventoryBalance.findUnique({
    where: { productId_warehouseId: { productId, warehouseId } },
  });
  return Number(b?.quantity ?? 0);
}

export async function fixtures() {
  const [products, warehouses, supplier, customer] = await Promise.all([
    prisma.product.findMany({ orderBy: { sku: 'asc' } }),
    prisma.warehouse.findMany({ orderBy: { code: 'asc' } }),
    prisma.supplier.findFirstOrThrow(),
    prisma.customer.findFirstOrThrow(),
  ]);
  const main = warehouses.find((w) => w.code === 'MAIN')!;
  const west = warehouses.find((w) => w.code === 'WEST')!;
  return { products, main, west, supplier, customer };
}

// The core inventory invariant: every balance equals the sum of its movements.
export async function ledgerMismatches() {
  return prisma.$queryRaw<{ productId: string; warehouseId: string }[]>`
    SELECT b."productId", b."warehouseId"
    FROM inventory_balances b
    LEFT JOIN (
      SELECT "productId", "warehouseId", SUM(quantity) AS total
      FROM stock_movements GROUP BY "productId", "warehouseId"
    ) m ON m."productId" = b."productId" AND m."warehouseId" = b."warehouseId"
    WHERE b.quantity <> COALESCE(m.total, 0)`;
}
