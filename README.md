# StockFlow

**StockFlow** is a focused inventory + sales ERP for small businesses (not full
accounting): a typed API and a matching single-page app that share the same
models, response shapes, and permission rules.

```
  backend/    Express 5 + TypeScript + Prisma 6 + PostgreSQL   → :4000
  frontend/   React 18 + Vite 5 + TypeScript + React Query      → :5173
```

## What it covers

- **Auth & RBAC** — JWT login; six roles expanded to a per-route permission set.
- **Catalog & partners** — products, categories, suppliers, customers.
- **Warehouses & inventory** — multi-warehouse balances backed by an append-only
  stock-movement ledger; a single engine is the only writer, so
  `balance == SUM(movements)` always holds and stock never goes negative.
- **Purchasing** — POs (DRAFT → SUBMITTED → APPROVED) → goods receipts (stock in).
- **Sales** — SOs (confirm) → shipments (stock out) → invoices, partial-fulfilment
  aware per line.
- **Invoices** — issue / pay / void (void reverses the sales order).
- **Reports** — dashboard, low-stock, inventory valuation, sales summary.

The frontend mirrors the backend's permission map to hide/disable actions a role
can't perform; the server still authorizes every request independently.

## Prerequisites

- **Node.js 20+**
- **PostgreSQL 14+** running locally (or reachable via `DATABASE_URL`)

## Run it — full runbook

Two terminals: one for the API, one for the web app. **Start the backend first.**

### 1 · Backend (`backend`)

```bash
cd backend

# Install dependencies
npm install

# Create the database + role (psql as a superuser) — matches .env.example
psql -U postgres -c "CREATE ROLE stockflow WITH LOGIN PASSWORD 'stockflow';"
psql -U postgres -c "CREATE DATABASE stockflow_ref OWNER stockflow;"

# Configure environment (JWT_SECRET must be >= 32 chars; edit if your PG differs)
cp .env.example .env

# Generate the Prisma client and apply the migrations.
# On a fresh DB this also runs the seed automatically (prisma.seed hook).
npx prisma generate
npx prisma migrate dev

# (Only if you need to re-seed later)
npm run db:seed

# Start the API → http://localhost:4000
npm run dev
```

### 2 · Frontend (`frontend`)

```bash
cd frontend

# Install dependencies
npm install

# Optional: the app calls /api by default, which Vite proxies to :4000.
# Only needed if your backend runs elsewhere.
cp .env.example .env

# Start the dev server → http://localhost:5173
npm run dev
```

Open **http://localhost:5173** and sign in. The login screen is prefilled with
the seeded admin account.

## Seeded accounts

All seeded users share the password **`Password123!`**:

| Email                      | Role       | Can do                                    |
| -------------------------- | ---------- | ----------------------------------------- |
| `admin@stockflow.dev`      | ADMIN      | Everything, including user management     |
| `manager@stockflow.dev`    | MANAGER    | Everything except managing users          |
| `purchasing@stockflow.dev` | PURCHASING | Products, suppliers, purchase orders      |
| `warehouse@stockflow.dev`  | WAREHOUSE  | Stock adjustments/transfers, receive/ship |
| `sales@stockflow.dev`      | SALES      | Customers, sales orders, invoicing        |
| `viewer@stockflow.dev`     | VIEWER     | Read-only across the app                  |

Sign in as different roles to watch the navigation and action buttons change.

## A tour to try

1. Sign in as **purchasing**, create a purchase order, submit it.
2. Sign in as **manager** (or admin), approve it.
3. Sign in as **warehouse**, receive the goods into a warehouse — watch stock rise
   on the Inventory page.
4. Sign in as **sales**, create a sales order, confirm it, ship it (stock falls),
   then raise an invoice.
5. Mark the invoice paid, then open **Reports** to see it in the sales summary and
   the stock reflected in valuation / low-stock.

## More detail

- Backend architecture, API surface, and response shapes:
  [`backend/README.md`](backend/README.md)
- Frontend stack, project structure, and conventions:
  [`frontend/README.md`](frontend/README.md)

## Notes

- **Money never touches floats.** It's stored as `Decimal` and travels over the
  API as decimal *strings*; the UI coerces to `Number` only for display.
- **Pricing previews** in the UI are for feedback while typing — the backend
  recomputes every line and total authoritatively on submit.
- **Auth token** is a JWT in `localStorage` (`stockflow.token`), sent as a
  `Bearer` header.
