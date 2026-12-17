import { PrismaClient, Role, AdjustmentReason, MovementType } from '@prisma/client';
import { hashPassword } from '../src/lib/password';
import { docNumber } from '../src/lib/document-number';
import { postMovements, type MovementInput } from '../src/modules/inventory/inventory.engine';

// Seed data for the StockFlow reference build. Idempotent: it wipes every table
// first (in FK-safe order), then recreates a small but complete dataset — one
// user per role, a catalog, partners, two warehouses, and opening stock.
//
// Opening balances are posted through the real inventory engine (as an
// "opening count" StockAdjustment) so the seeded data satisfies the same
// invariant the app enforces: balance.quantity == SUM(movement.quantity).

const prisma = new PrismaClient();

const DEFAULT_PASSWORD = 'Password123!';

async function wipe() {
  // Children before parents. Line tables cascade from their headers, but we
  // delete explicitly so the order is obvious and the seed stays deletable even
  // if cascade rules change.
  await prisma.stockMovement.deleteMany();
  await prisma.inventoryBalance.deleteMany();

  await prisma.goodsReceiptLine.deleteMany();
  await prisma.goodsReceipt.deleteMany();
  await prisma.purchaseOrderLine.deleteMany();
  await prisma.purchaseOrder.deleteMany();

  await prisma.invoiceLine.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.shipmentLine.deleteMany();
  await prisma.shipment.deleteMany();
  await prisma.salesOrderLine.deleteMany();
  await prisma.salesOrder.deleteMany();

  await prisma.stockAdjustmentLine.deleteMany();
  await prisma.stockAdjustment.deleteMany();
  await prisma.stockTransferLine.deleteMany();
  await prisma.stockTransfer.deleteMany();

  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.warehouse.deleteMany();
  await prisma.user.deleteMany();
}

async function seedUsers() {
  const passwordHash = await hashPassword(DEFAULT_PASSWORD);
  const people: { email: string; name: string; role: Role }[] = [
    { email: 'admin@stockflow.dev', name: 'Ada Admin', role: Role.ADMIN },
    { email: 'manager@stockflow.dev', name: 'Mo Manager', role: Role.MANAGER },
    { email: 'purchasing@stockflow.dev', name: 'Pat Purchasing', role: Role.PURCHASING },
    { email: 'warehouse@stockflow.dev', name: 'Wren Warehouse', role: Role.WAREHOUSE },
    { email: 'sales@stockflow.dev', name: 'Sam Sales', role: Role.SALES },
    { email: 'viewer@stockflow.dev', name: 'Vic Viewer', role: Role.VIEWER },
  ];

  const users = await Promise.all(
    people.map((p) => prisma.user.create({ data: { ...p, passwordHash } })),
  );
  return Object.fromEntries(users.map((u) => [u.role, u])) as Record<Role, (typeof users)[number]>;
}

async function seedCatalog() {
  const [beverages, snacks, cleaning, stationery] = await Promise.all([
    prisma.category.create({ data: { name: 'Beverages' } }),
    prisma.category.create({ data: { name: 'Snacks' } }),
    prisma.category.create({ data: { name: 'Cleaning' } }),
    prisma.category.create({ data: { name: 'Stationery' } }),
  ]);

  const productSpecs = [
    { sku: 'BEV-COLA-330', name: 'Cola 330ml Can', unit: 'can', costPrice: '0.35', sellPrice: '0.90', reorderPoint: '240', categoryId: beverages.id },
    { sku: 'BEV-WATER-500', name: 'Spring Water 500ml', unit: 'bottle', costPrice: '0.20', sellPrice: '0.60', reorderPoint: '300', categoryId: beverages.id },
    { sku: 'BEV-COFFEE-1KG', name: 'Ground Coffee 1kg', unit: 'bag', costPrice: '6.50', sellPrice: '12.00', reorderPoint: '30', categoryId: beverages.id },
    { sku: 'SNK-CHIPS-150', name: 'Potato Chips 150g', unit: 'bag', costPrice: '0.80', sellPrice: '1.75', reorderPoint: '120', categoryId: snacks.id },
    { sku: 'SNK-CHOC-100', name: 'Milk Chocolate 100g', unit: 'bar', costPrice: '0.90', sellPrice: '1.95', reorderPoint: '100', categoryId: snacks.id },
    { sku: 'CLN-SOAP-1L', name: 'Dish Soap 1L', unit: 'bottle', costPrice: '1.10', sellPrice: '2.50', reorderPoint: '60', categoryId: cleaning.id },
    { sku: 'CLN-WIPES-80', name: 'Surface Wipes 80ct', unit: 'pack', costPrice: '1.40', sellPrice: '3.20', reorderPoint: '50', categoryId: cleaning.id },
    { sku: 'STA-PEN-BLU', name: 'Ballpoint Pen Blue', unit: 'unit', costPrice: '0.10', sellPrice: '0.45', reorderPoint: '500', categoryId: stationery.id },
    { sku: 'STA-NOTE-A5', name: 'Notebook A5 Ruled', unit: 'unit', costPrice: '0.75', sellPrice: '1.90', reorderPoint: '80', categoryId: stationery.id },
    { sku: 'STA-TAPE-48', name: 'Packing Tape 48mm', unit: 'roll', costPrice: '0.60', sellPrice: '1.50', reorderPoint: '90', categoryId: stationery.id },
  ];

  const products = await Promise.all(
    productSpecs.map((p) => prisma.product.create({ data: p })),
  );
  return products;
}

async function seedPartners() {
  const suppliers = await Promise.all([
    prisma.supplier.create({
      data: { name: 'Northwind Wholesale', email: 'orders@northwind.example', phone: '+1-555-0100', address: '12 Trade Ave, Portland', taxNumber: 'NW-8842' },
    }),
    prisma.supplier.create({
      data: { name: 'Summit Distributors', email: 'sales@summit.example', phone: '+1-555-0110', address: '400 Ridge Rd, Denver', taxNumber: 'SD-1207' },
    }),
    prisma.supplier.create({
      data: { name: 'Harbor Supply Co', email: 'hello@harborsupply.example', phone: '+1-555-0120' },
    }),
  ]);

  const customers = await Promise.all([
    prisma.customer.create({
      data: { name: 'Corner Cafe', email: 'buy@cornercafe.example', phone: '+1-555-0200', address: '5 Main St, Austin', taxNumber: 'CC-3391' },
    }),
    prisma.customer.create({
      data: { name: 'Blue Note Bistro', email: 'ap@bluenote.example', phone: '+1-555-0210', address: '88 River Walk, Nashville' },
    }),
    prisma.customer.create({
      data: { name: 'Quickstop Market', email: 'orders@quickstop.example', phone: '+1-555-0220' },
    }),
  ]);

  return { suppliers, customers };
}

async function seedWarehouses() {
  const main = await prisma.warehouse.create({
    data: { code: 'MAIN', name: 'Main Warehouse', address: '1 Depot Way, Chicago' },
  });
  const west = await prisma.warehouse.create({
    data: { code: 'WEST', name: 'West Coast Hub', address: '250 Bay St, Oakland' },
  });
  return { main, west };
}

// Establish opening stock through the engine so balances match the ledger.
// Each warehouse gets one "opening count" adjustment; every product is stocked
// in MAIN and a subset in WEST. A couple of products are deliberately left at
// or below reorder point so the low-stock report has something to show.
async function seedOpeningStock(
  products: Awaited<ReturnType<typeof seedCatalog>>,
  warehouses: Awaited<ReturnType<typeof seedWarehouses>>,
  createdById: string,
) {
  const bySku = Object.fromEntries(products.map((p) => [p.sku, p]));

  // sku -> [mainQty, westQty]. Chosen so BEV-COFFEE-1KG (reorder 30) lands at 25
  // and STA-TAPE-48 (reorder 90) lands at 40 → both flagged low.
  const opening: Record<string, [number, number]> = {
    'BEV-COLA-330': [800, 300],
    'BEV-WATER-500': [1000, 400],
    'BEV-COFFEE-1KG': [25, 0],
    'SNK-CHIPS-150': [500, 150],
    'SNK-CHOC-100': [400, 120],
    'CLN-SOAP-1L': [180, 0],
    'CLN-WIPES-80': [140, 60],
    'STA-PEN-BLU': [2000, 800],
    'STA-NOTE-A5': [300, 0],
    'STA-TAPE-48': [40, 0],
  };

  await prisma.$transaction(async (tx) => {
    for (const [warehouseKey, index] of [
      ['main', 0],
      ['west', 1],
    ] as const) {
      const warehouse = warehouses[warehouseKey];
      const movements: MovementInput[] = [];

      for (const [sku, qtys] of Object.entries(opening)) {
        const qty = qtys[index];
        if (qty <= 0) continue;
        const product = bySku[sku];
        movements.push({
          productId: product.id,
          warehouseId: warehouse.id,
          type: MovementType.ADJUSTMENT_IN,
          quantity: qty,
          unitCost: product.costPrice.toString(),
          referenceType: 'ADJUSTMENT',
          referenceId: '', // set below once the adjustment header exists
          note: 'Opening balance',
          createdById,
        });
      }

      if (movements.length === 0) continue;

      const seq = (await tx.stockAdjustment.count()) + 1;
      const adjustment = await tx.stockAdjustment.create({
        data: {
          number: docNumber('ADJ', seq),
          warehouseId: warehouse.id,
          reason: AdjustmentReason.COUNT_CORRECTION,
          notes: 'Opening stock count',
          createdById,
          lines: {
            create: movements.map((m) => ({ productId: m.productId, quantity: m.quantity as number })),
          },
        },
      });

      await postMovements(
        tx,
        movements.map((m) => ({ ...m, referenceId: adjustment.id })),
      );
    }
  });
}

async function main() {
  console.log('Seeding StockFlow reference database...');
  await wipe();

  const users = await seedUsers();
  const products = await seedCatalog();
  const { suppliers, customers } = await seedPartners();
  const warehouses = await seedWarehouses();
  await seedOpeningStock(products, warehouses, users.ADMIN.id);

  console.log('Seed complete:');
  console.log(`  users:       ${Object.keys(users).length} (one per role)`);
  console.log(`  products:    ${products.length}`);
  console.log(`  suppliers:   ${suppliers.length}`);
  console.log(`  customers:   ${customers.length}`);
  console.log(`  warehouses:  ${warehouses.main.code}, ${warehouses.west.code}`);
  console.log('');
  console.log(`Login with any seeded account, password: ${DEFAULT_PASSWORD}`);
  console.log('  admin@stockflow.dev  manager@stockflow.dev  purchasing@stockflow.dev');
  console.log('  warehouse@stockflow.dev  sales@stockflow.dev  viewer@stockflow.dev');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
