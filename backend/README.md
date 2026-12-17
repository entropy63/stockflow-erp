# StockFlow — Reference Backend

A complete, runnable reference implementation of the StockFlow API: an
inventory + sales ERP for small businesses (not full accounting). Express 5 +
TypeScript + Prisma 6 + PostgreSQL.

This is the `reference/` build — a full working example. It is separate from the
hand-built top-level `backend/` and does not touch it.

## What's inside

- **Auth & RBAC** — JWT login; six roles (`ADMIN`, `MANAGER`, `PURCHASING`,
  `WAREHOUSE`, `SALES`, `VIEWER`) expanded to a permission set enforced per route.
- **Catalog** — products, categories.
- **Partners** — suppliers, customers.
- **Warehouses & inventory** — multi-warehouse on-hand balances backed by an
  append-only stock-movement ledger. A single inventory engine is the only code
  allowed to write movements/balances, so for every (product, warehouse)
  `balance.quantity == SUM(movement.quantity)` always holds, and stock can never
  go negative.
- **Purchasing** — purchase orders with a DRAFT → SUBMITTED → APPROVED workflow,
  then goods receipts that post stock in.
- **Sales** — sales orders → shipments (stock out) → invoices, with partial
  fulfilment tracked per line.
- **Invoices** — issue / pay / void, with void correctly reversing the sales order.
- **Reports** — dashboard, low-stock, inventory valuation, sales summary.

## Architecture

```
HTTP → routes → controller → service → repository → Prisma → PostgreSQL
                                 │
                                 └── inventory engine (transactional stock writes)
```

Each feature lives in `src/modules/<name>/` as `*.schema.ts` (Zod I/O),
`*.repository.ts` (Prisma access), `*.service.ts` (business rules),
`*.controller.ts` (HTTP glue), and `*.routes.ts`. Multi-table workflows
(receive, ship, invoice, adjust, transfer) run inside a Prisma transaction in the
service layer and route all stock changes through the engine.

## Prerequisites

- Node.js 20+
- PostgreSQL 14+ running locally (or reachable via `DATABASE_URL`)

## Setup

From this directory (`reference/backend`):

```bash
# 1. Install dependencies
npm install

# 2. Create the database + role (psql as a superuser). Matches .env below.
psql -U postgres -c "CREATE ROLE stockflow WITH LOGIN PASSWORD 'stockflow';"
psql -U postgres -c "CREATE DATABASE stockflow_ref OWNER stockflow;"

# 3. Configure environment
cp .env.example .env
#   Then edit .env if your Postgres differs. JWT_SECRET must be >= 32 chars.

# 4. Generate the Prisma client + create the schema
npx prisma generate
npx prisma migrate dev --name init

# 5. Seed sample data (users, catalog, partners, warehouses, opening stock)
npm run db:seed

# 6. Run
npm run dev            # http://localhost:4000  (tsx watch)
```

`npx prisma migrate dev` both creates the migration and applies it. On a fresh
database it also runs the seed automatically (via the `prisma.seed` hook), so
step 5 is only needed when you want to re-seed.

## Seeded accounts

All use the password **`Password123!`**:

| Email                      | Role       |
| -------------------------- | ---------- |
| `admin@stockflow.dev`      | ADMIN      |
| `manager@stockflow.dev`    | MANAGER    |
| `purchasing@stockflow.dev` | PURCHASING |
| `warehouse@stockflow.dev`  | WAREHOUSE  |
| `sales@stockflow.dev`      | SALES      |
| `viewer@stockflow.dev`     | VIEWER     |

## Trying it out

```bash
# Log in → get a token
curl -s http://localhost:4000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@stockflow.dev","password":"Password123!"}'

# Use the token
TOKEN=... # copy "token" from the response
curl -s http://localhost:4000/api/reports/dashboard -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:4000/api/products         -H "Authorization: Bearer $TOKEN"
```

## API surface

All routes are under `/api`. Everything except `/health` and `/auth/login`
requires `Authorization: Bearer <token>`.

| Prefix                 | Purpose                                        |
| ---------------------- | ---------------------------------------------- |
| `/health`              | Liveness check (no auth)                       |
| `/auth`                | `POST /login`, `GET /me`                       |
| `/users`               | User admin (ADMIN)                             |
| `/categories`          | Product categories                             |
| `/products`            | Catalog                                        |
| `/suppliers`           | Suppliers                                      |
| `/customers`           | Customers                                      |
| `/warehouses`          | Warehouses                                     |
| `/inventory`           | Balances, movements, adjustments, transfers    |
| `/purchase-orders`     | POs, submit/approve/cancel, goods receipts     |
| `/sales-orders`        | SOs, confirm/cancel, shipments, invoices       |
| `/invoices`            | List, pay, void                                |
| `/reports`             | Dashboard, low-stock, valuation, sales summary |

### Response shapes

```jsonc
// Success — single resource
{ "product": { ... } }

// Success — list
{ "data": [ ... ], "meta": { "page": 1, "pageSize": 20, "total": 42, "totalPages": 3 } }

// Error
{ "error": { "code": "NOT_FOUND", "message": "Product abc not found" } }
```

## Scripts

| Command            | Does                                        |
| ------------------ | ------------------------------------------- |
| `npm run dev`      | Start with reload (`tsx watch`)             |
| `npm run build`    | Type-check + emit to `dist/`                |
| `npm start`        | Run the built server                        |
| `npm run db:seed`  | Re-seed the database                        |
| `npm test`         | Run the Vitest suite                        |
| `npm run lint`     | ESLint                                       |
| `npm run format`   | Prettier                                    |

## Notes

- Money is stored as `Decimal(14,2)` and quantities as `Decimal(18,3)` — no
  floats ever touch money. Pricing math lives in `src/domain/pricing.ts`.
- Document numbers (`PO-000042`, `INV-000042`, …) are generated from a per-model
  row count inside the creating transaction.
- The seed posts opening stock through the real engine (as an "opening count"
  adjustment), so the seeded data satisfies the same balance/ledger invariant the
  app enforces at runtime.
