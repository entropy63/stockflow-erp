# StockFlow — Reference Frontend

A React + Vite + TypeScript single-page app for the StockFlow reference API. It
covers the full workflow: catalog and partner management, stock adjustments and
transfers, the purchase-order approval → receipt flow, the sales-order
confirm → ship → invoice flow, invoicing, and reporting — all gated by the same
role permissions the backend enforces.

> This is the **reference** build that lives alongside the hand-written
> `backend/`. It is self-contained under `reference/` and safe to run, delete,
> or regenerate without touching your own work.

## Stack

- **React 18** with **react-router-dom 6** for routing
- **@tanstack/react-query 5** for server state (caching, invalidation, retries)
- **Vite 5** dev server + build, with a `/api` proxy to the backend
- Plain CSS design system (CSS variables, no UI library) in `src/index.css`
- No global state library — auth lives in a small context, everything else is
  React Query cache

## Prerequisites

- Node.js 20+
- The reference backend running on `http://localhost:4000`
  (see [`../backend/README.md`](../backend/README.md))

## Setup

```bash
cd reference/frontend

# 1. Install dependencies
npm install

# 2. (Optional) configure the API location
cp .env.example .env
```

`.env` controls how the app reaches the API:

```ini
# Path or absolute URL the fetch wrapper calls. Default is the Vite proxy.
VITE_API_URL=/api
```

By default the app calls `/api`, which Vite proxies to the backend so there is
**no CORS setup in dev** and everything is same-origin. To point at a backend on
another host or port, either set `VITE_PROXY_TARGET` (proxy target) or set
`VITE_API_URL` to an absolute URL.

## Run

```bash
# Start the backend first (in reference/backend): npm run dev

# Then, in reference/frontend:
npm run dev
```

Open the printed URL (default **http://localhost:5173**). The login screen is
prefilled with the seeded admin account.

### Seeded accounts

All seeded users share the password **`Password123!`** (from the backend seed):

| Email                     | Role       | Can do                                    |
| ------------------------- | ---------- | ----------------------------------------- |
| `admin@stockflow.dev`     | ADMIN      | Everything, including user management     |
| `manager@stockflow.dev`   | MANAGER    | Everything except managing users          |
| `purchasing@stockflow.dev`| PURCHASING | Products, suppliers, purchase orders      |
| `warehouse@stockflow.dev` | WAREHOUSE  | Stock adjustments/transfers, receive/ship |
| `sales@stockflow.dev`     | SALES      | Customers, sales orders, invoicing        |
| `viewer@stockflow.dev`    | VIEWER     | Read-only across the app                  |

Sign in as different roles to see the navigation and action buttons change — the
UI hides what a role can't do, and the backend enforces the same rules.

## Scripts

| Script            | What it does                                   |
| ----------------- | ---------------------------------------------- |
| `npm run dev`     | Start the Vite dev server with API proxy       |
| `npm run build`   | Type-check (`tsc --noEmit`) then build to `dist/` |
| `npm run preview` | Serve the production build locally             |
| `npm run lint`    | Run ESLint over the project                    |
| `npm run format`  | Format `src` with Prettier                     |

## Project structure

```
src/
  main.tsx              App bootstrap: providers (React Query, Router, Auth, Toast)
  App.tsx               Route table, permission-guarded
  index.css             Design system (variables, layout, components)
  types.ts              API types — mirrors the backend models/response shapes

  lib/
    api.ts              fetch wrapper: bearer token, error envelope → ApiError
    useResource.ts      React Query helpers: useList/useOne/useOptions/useAction
    permissions.ts      Client mirror of the backend ROLE_PERMISSIONS map
    format.ts           money/qty/date formatters, status → badge tone
    pricing.ts          Client-side line/total preview (server recomputes)

  auth/
    AuthContext.tsx     Session bootstrap, login/logout, can(permission)
    LoginPage.tsx       Login screen

  components/
    Layout.tsx          Sidebar shell, permission-gated nav
    ProtectedRoute.tsx  RequireAuth + RequirePermission guards
    ui.tsx              Button, Badge, Card, states, Pagination, PageHeader
    form.tsx            Field, Input, Select, Textarea
    Modal.tsx           Modal, ConfirmModal, FormModal (form-by-id submit)
    Toast.tsx           Toast provider + useToast
    CrudPage.tsx        Generic list+create+edit+delete shell
    PartnerPage.tsx     Shared suppliers/customers page
    OrderForm.tsx       Shared PO/SO create+edit form (live totals)
    OrderListPage.tsx   Shared PO/SO list
    OrderDetailLayout.tsx  Shared PO/SO detail scaffold (header, lines, totals)

  pages/
    DashboardPage.tsx
    ProductsPage.tsx  CategoriesPage.tsx
    SuppliersPage.tsx CustomersPage.tsx  WarehousesPage.tsx
    InventoryPage.tsx
    PurchaseOrdersPage.tsx  PurchaseOrderDetailPage.tsx
    SalesOrdersPage.tsx     SalesOrderDetailPage.tsx
    InvoicesPage.tsx
    ReportsPage.tsx
    UsersPage.tsx
```

## Notes

- **Money and quantities** arrive from the API as decimal *strings* to avoid
  float drift. The UI only coerces to `Number` for display (see `lib/format.ts`).
- **Pricing previews** in the order form are computed client-side purely for
  feedback while typing; the backend recomputes every line and total
  authoritatively on submit, so the saved figures are the source of truth.
- **Permissions** are mirrored from the backend only to hide/disable actions a
  role can't perform. The server still authorizes every request, so a tampered
  client just gets a 403.
- **Auth token** is a JWT kept in `localStorage` under `stockflow.token` and
  sent as a `Bearer` header. Sign-in bootstraps from `GET /auth/me`.
```
