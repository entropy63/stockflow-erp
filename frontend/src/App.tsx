import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RequireAuth, RequirePermission } from './components/ProtectedRoute';
import { LoginPage } from './auth/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { CustomersPage } from './pages/CustomersPage';
import { WarehousesPage } from './pages/WarehousesPage';
import { InventoryPage } from './pages/InventoryPage';
import { PurchaseOrdersPage } from './pages/PurchaseOrdersPage';
import { PurchaseOrderDetailPage } from './pages/PurchaseOrderDetailPage';
import { SalesOrdersPage } from './pages/SalesOrdersPage';
import { SalesOrderDetailPage } from './pages/SalesOrderDetailPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { InvoicePrintPage } from './pages/InvoicePrintPage';
import { ReportsPage } from './pages/ReportsPage';
import { UsersPage } from './pages/UsersPage';
import type { Permission } from './lib/permissions';
import type { JSX } from 'react';

// Small helper to keep the route table readable.
function guard(permission: Permission, element: JSX.Element) {
  return <RequirePermission permission={permission}>{element}</RequirePermission>;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/invoices/:id/print"
        element={<RequireAuth>{guard('sales:read', <InvoicePrintPage />)}</RequireAuth>}
      />
      <Route
        path="/"
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={guard('report:read', <DashboardPage />)} />
        <Route path="products" element={guard('product:read', <ProductsPage />)} />
        <Route path="categories" element={guard('product:read', <CategoriesPage />)} />
        <Route path="suppliers" element={guard('partner:read', <SuppliersPage />)} />
        <Route path="customers" element={guard('partner:read', <CustomersPage />)} />
        <Route path="warehouses" element={guard('warehouse:read', <WarehousesPage />)} />
        <Route path="inventory" element={guard('inventory:read', <InventoryPage />)} />
        <Route path="purchase-orders" element={guard('purchase:read', <PurchaseOrdersPage />)} />
        <Route
          path="purchase-orders/:id"
          element={guard('purchase:read', <PurchaseOrderDetailPage />)}
        />
        <Route path="sales-orders" element={guard('sales:read', <SalesOrdersPage />)} />
        <Route path="sales-orders/:id" element={guard('sales:read', <SalesOrderDetailPage />)} />
        <Route path="invoices" element={guard('sales:read', <InvoicesPage />)} />
        <Route path="reports" element={guard('report:read', <ReportsPage />)} />
        <Route path="users" element={guard('user:read', <UsersPage />)} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
