import { describe, it, expect } from 'vitest';
import { signIn, fixtures, balanceOf, ledgerMismatches, prisma } from './helpers';

async function approvedPo(qty: number) {
  const { products, supplier } = await fixtures();
  const p = products[3];
  const purchasing = await signIn('purchasing@stockflow.dev');
  const manager = await signIn('manager@stockflow.dev');
  const created = await purchasing.post('/api/purchase-orders').send({
    supplierId: supplier.id,
    lines: [{ productId: p.id, quantity: qty, unitCost: 1.25 }],
  });
  expect(created.status).toBe(201);
  const po = created.body.order ?? created.body.purchaseOrder ?? created.body;
  expect((await purchasing.post(`/api/purchase-orders/${po.id}/submit`)).status).toBe(200);
  expect((await manager.post(`/api/purchase-orders/${po.id}/approve`)).status).toBe(200);
  return { po, product: p, manager };
}

async function confirmedSo(qty: number, productIndex = 4) {
  const { products, customer } = await fixtures();
  const p = products[productIndex];
  const sales = await signIn('sales@stockflow.dev');
  const created = await sales.post('/api/sales-orders').send({
    customerId: customer.id,
    lines: [{ productId: p.id, quantity: qty, unitPrice: 2.5 }],
  });
  expect(created.status).toBe(201);
  const so = created.body.order ?? created.body.salesOrder ?? created.body;
  expect((await sales.post(`/api/sales-orders/${so.id}/confirm`)).status).toBe(200);
  return { so, product: p, sales };
}

describe('purchasing flow', () => {
  it('draft → submitted → approved → received raises stock', async () => {
    const { main } = await fixtures();
    const { po, product } = await approvedPo(40);
    const before = await balanceOf(product.id, main.id);
    const wh = await signIn('warehouse@stockflow.dev');

    const lines = await prisma.purchaseOrderLine.findMany({ where: { purchaseOrderId: po.id } });
    const part = await wh.post(`/api/purchase-orders/${po.id}/receipts`).send({
      warehouseId: main.id,
      lines: [{ purchaseOrderLineId: lines[0].id, quantity: 15 }],
    });
    expect(part.status).toBe(201);
    expect((await prisma.purchaseOrder.findUniqueOrThrow({ where: { id: po.id } })).status).toBe(
      'PARTIALLY_RECEIVED',
    );

    const rest = await wh.post(`/api/purchase-orders/${po.id}/receipts`).send({
      warehouseId: main.id,
      lines: [{ purchaseOrderLineId: lines[0].id, quantity: 25 }],
    });
    expect(rest.status).toBe(201);
    expect((await prisma.purchaseOrder.findUniqueOrThrow({ where: { id: po.id } })).status).toBe(
      'RECEIVED',
    );
    expect(await balanceOf(product.id, main.id)).toBe(before + 40);

    const over = await wh.post(`/api/purchase-orders/${po.id}/receipts`).send({
      warehouseId: main.id,
      lines: [{ purchaseOrderLineId: lines[0].id, quantity: 1 }],
    });
    expect(over.status).toBe(422);
    expect(await ledgerMismatches()).toEqual([]);
  });

  it('a double-clicked approve only applies once', async () => {
    const { supplier, products } = await fixtures();
    const purchasing = await signIn('purchasing@stockflow.dev');
    const manager = await signIn('manager@stockflow.dev');
    const created = await purchasing.post('/api/purchase-orders').send({
      supplierId: supplier.id,
      lines: [{ productId: products[0].id, quantity: 1, unitCost: 1 }],
    });
    const po = created.body.order ?? created.body.purchaseOrder ?? created.body;
    await purchasing.post(`/api/purchase-orders/${po.id}/submit`);

    const results = await Promise.all([
      manager.post(`/api/purchase-orders/${po.id}/approve`),
      manager.post(`/api/purchase-orders/${po.id}/approve`),
    ]);
    const codes = results.map((r) => r.status).sort();
    expect(codes[0]).toBe(200);
    expect([409, 422]).toContain(codes[1]);
  });

  it('a double-clicked receive of the full quantity only adds stock once', async () => {
    const { main } = await fixtures();
    const { po, product } = await approvedPo(12);
    const before = await balanceOf(product.id, main.id);
    const wh = await signIn('warehouse@stockflow.dev');
    const [line] = await prisma.purchaseOrderLine.findMany({ where: { purchaseOrderId: po.id } });

    const results = await Promise.all(
      Array.from({ length: 3 }, () =>
        wh.post(`/api/purchase-orders/${po.id}/receipts`).send({
          warehouseId: main.id,
          lines: [{ purchaseOrderLineId: line.id, quantity: 12 }],
        }),
      ),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await balanceOf(product.id, main.id)).toBe(before + 12);
    expect(await ledgerMismatches()).toEqual([]);
  });
});

describe('sales flow', () => {
  it('confirm → ship → invoice → pay lowers stock and bills the customer', async () => {
    const { main } = await fixtures();
    const { so, product, sales } = await confirmedSo(5);
    const before = await balanceOf(product.id, main.id);
    const wh = await signIn('warehouse@stockflow.dev');
    const [line] = await prisma.salesOrderLine.findMany({ where: { salesOrderId: so.id } });

    const ship = await wh.post(`/api/sales-orders/${so.id}/shipments`).send({
      warehouseId: main.id,
      lines: [{ salesOrderLineId: line.id, quantity: 5 }],
    });
    expect(ship.status).toBe(201);
    expect(await balanceOf(product.id, main.id)).toBe(before - 5);

    const inv = await sales.post(`/api/sales-orders/${so.id}/invoices`).send({});
    expect(inv.status).toBe(201);
    const invoice = inv.body.invoice ?? inv.body;
    expect(Number(invoice.total)).toBeCloseTo(12.5);
    expect((await prisma.salesOrder.findUniqueOrThrow({ where: { id: so.id } })).status).toBe('INVOICED');

    expect((await sales.post(`/api/invoices/${invoice.id}/pay`)).status).toBe(200);
    expect((await sales.post(`/api/invoices/${invoice.id}/pay`)).status).toBe(422);
    expect(await ledgerMismatches()).toEqual([]);
  });

  it('refuses to ship more than is in stock', async () => {
    const { main } = await fixtures();
    const { so, product } = await confirmedSo(1, 5);
    const have = await balanceOf(product.id, main.id);
    await prisma.salesOrderLine.updateMany({
      where: { salesOrderId: so.id },
      data: { quantity: have + 1 },
    });
    const wh = await signIn('warehouse@stockflow.dev');
    const [line] = await prisma.salesOrderLine.findMany({ where: { salesOrderId: so.id } });
    const res = await wh.post(`/api/sales-orders/${so.id}/shipments`).send({
      warehouseId: main.id,
      lines: [{ salesOrderLineId: line.id, quantity: have + 1 }],
    });
    expect(res.status).toBe(422);
    expect(await balanceOf(product.id, main.id)).toBe(have);
  });

  it('a double-clicked ship only removes stock once', async () => {
    const { main } = await fixtures();
    const { so, product } = await confirmedSo(2, 6);
    const before = await balanceOf(product.id, main.id);
    const wh = await signIn('warehouse@stockflow.dev');
    const [line] = await prisma.salesOrderLine.findMany({ where: { salesOrderId: so.id } });

    const results = await Promise.all(
      Array.from({ length: 3 }, () =>
        wh.post(`/api/sales-orders/${so.id}/shipments`).send({
          warehouseId: main.id,
          lines: [{ salesOrderLineId: line.id, quantity: 2 }],
        }),
      ),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await balanceOf(product.id, main.id)).toBe(before - 2);
  });
});

describe('document numbers', () => {
  it('are unique when many orders are created at the same moment', async () => {
    const { supplier, products } = await fixtures();
    const purchasing = await signIn('purchasing@stockflow.dev');
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        purchasing.post('/api/purchase-orders').send({
          supplierId: supplier.id,
          lines: [{ productId: products[0].id, quantity: 1, unitCost: 1 }],
        }),
      ),
    );
    expect(results.every((r) => r.status === 201)).toBe(true);
    const numbers = results.map((r) => (r.body.order ?? r.body.purchaseOrder ?? r.body).number);
    expect(new Set(numbers).size).toBe(10);
    numbers.forEach((n) => expect(n).toMatch(/^PO-\d{6}$/));
  });

  it('are not reused after a document is deleted', async () => {
    const { supplier, products } = await fixtures();
    const purchasing = await signIn('purchasing@stockflow.dev');
    const make = () =>
      purchasing.post('/api/purchase-orders').send({
        supplierId: supplier.id,
        lines: [{ productId: products[0].id, quantity: 1, unitCost: 1 }],
      });
    const first = (await make()).body;
    const firstPo = first.order ?? first.purchaseOrder ?? first;
    await prisma.purchaseOrderLine.deleteMany({ where: { purchaseOrderId: firstPo.id } });
    await prisma.purchaseOrder.delete({ where: { id: firstPo.id } });
    const second = (await make()).body;
    expect((second.order ?? second.purchaseOrder ?? second).number).not.toBe(firstPo.number);
  });
});

describe('list search and date filters', () => {
  it('finds orders by number or partner name and by date', async () => {
    const { supplier, products } = await fixtures();
    const purchasing = await signIn('purchasing@stockflow.dev');
    const created = await purchasing.post('/api/purchase-orders').send({
      supplierId: supplier.id,
      lines: [{ productId: products[0].id, quantity: 1, unitCost: 1 }],
    });
    const po = created.body.order ?? created.body.purchaseOrder ?? created.body;

    const byNumber = await purchasing.get('/api/purchase-orders').query({ search: po.number.toLowerCase() });
    expect(byNumber.body.data.map((o: { id: string }) => o.id)).toEqual([po.id]);

    const byPartner = await purchasing
      .get('/api/purchase-orders')
      .query({ search: supplier.name.slice(0, 5).toUpperCase() });
    expect(byPartner.body.data.length).toBeGreaterThan(0);
    expect(byPartner.body.data.every((o: { supplierId: string }) => o.supplierId === supplier.id)).toBe(true);

    const day = new Date().toISOString().slice(0, 10);
    const todayOnly = await purchasing.get('/api/purchase-orders').query({ from: day, to: day, pageSize: 100 });
    expect(todayOnly.body.data.some((o: { id: string }) => o.id === po.id)).toBe(true);
    const past = await purchasing.get('/api/purchase-orders').query({ to: '2000-01-01' });
    expect(past.body.data).toEqual([]);
  });
});
