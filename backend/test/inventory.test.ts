import { describe, it, expect } from 'vitest';
import { signIn, fixtures, balanceOf, ledgerMismatches } from './helpers';

describe('inventory ledger', () => {
  it('starts consistent: every balance equals the sum of its movements', async () => {
    expect(await ledgerMismatches()).toEqual([]);
  });

  it('applies adjustments in both directions', async () => {
    const { products, main } = await fixtures();
    const p = products[0];
    const wh = await signIn('warehouse@stockflow.dev');
    const before = await balanceOf(p.id, main.id);

    const up = await wh.post('/api/inventory/adjustments').send({
      warehouseId: main.id,
      reason: 'COUNT_CORRECTION',
      lines: [{ productId: p.id, quantity: 10 }],
    });
    expect(up.status).toBe(201);
    const down = await wh.post('/api/inventory/adjustments').send({
      warehouseId: main.id,
      reason: 'DAMAGE',
      lines: [{ productId: p.id, quantity: -4 }],
    });
    expect(down.status).toBe(201);

    expect(await balanceOf(p.id, main.id)).toBe(before + 6);
    expect(await ledgerMismatches()).toEqual([]);
  });

  it('never lets stock go negative, and rolls back the whole document', async () => {
    const { products, main } = await fixtures();
    const [a, b] = products;
    const wh = await signIn('warehouse@stockflow.dev');
    const beforeA = await balanceOf(a.id, main.id);
    const beforeB = await balanceOf(b.id, main.id);

    const res = await wh.post('/api/inventory/adjustments').send({
      warehouseId: main.id,
      reason: 'LOSS',
      lines: [
        { productId: a.id, quantity: -1 },
        { productId: b.id, quantity: -(beforeB + 1) },
      ],
    });
    expect(res.status).toBe(422);
    expect(await balanceOf(a.id, main.id)).toBe(beforeA);
    expect(await balanceOf(b.id, main.id)).toBe(beforeB);
    expect(await ledgerMismatches()).toEqual([]);
  });

  it('moves stock between warehouses with transfers', async () => {
    const { products, main, west } = await fixtures();
    const p = products[1];
    const wh = await signIn('warehouse@stockflow.dev');
    const fromBefore = await balanceOf(p.id, main.id);
    const toBefore = await balanceOf(p.id, west.id);

    const res = await wh.post('/api/inventory/transfers').send({
      fromWarehouseId: main.id,
      toWarehouseId: west.id,
      lines: [{ productId: p.id, quantity: 3 }],
    });
    expect(res.status).toBe(201);
    expect(await balanceOf(p.id, main.id)).toBe(fromBefore - 3);
    expect(await balanceOf(p.id, west.id)).toBe(toBefore + 3);
    expect(await ledgerMismatches()).toEqual([]);
  });

  it('stays consistent under concurrent withdrawals of the last units', async () => {
    const { products, west } = await fixtures();
    const p = products[2];
    const wh = await signIn('warehouse@stockflow.dev');
    const have = await balanceOf(p.id, west.id);
    expect(have).toBeGreaterThan(0);

    // Five parallel requests each try to take all remaining stock.
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        wh.post('/api/inventory/adjustments').send({
          warehouseId: west.id,
          reason: 'LOSS',
          lines: [{ productId: p.id, quantity: -have }],
        }),
      ),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await balanceOf(p.id, west.id)).toBe(0);
    expect(await ledgerMismatches()).toEqual([]);
  });
});
