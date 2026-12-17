// Shared API types — mirrors the backend's Prisma models and response shapes.
// Money and quantity Decimals arrive as strings over JSON; the UI parses them
// with Number() only for display (see lib/format).

export type Role = 'ADMIN' | 'MANAGER' | 'PURCHASING' | 'WAREHOUSE' | 'SALES' | 'VIEWER';

export type PurchaseOrderStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'PARTIALLY_RECEIVED'
  | 'RECEIVED'
  | 'CLOSED'
  | 'CANCELLED';

export type SalesOrderStatus =
  | 'DRAFT'
  | 'CONFIRMED'
  | 'PARTIALLY_SHIPPED'
  | 'SHIPPED'
  | 'INVOICED'
  | 'CLOSED'
  | 'CANCELLED';

export type InvoiceStatus = 'DRAFT' | 'ISSUED' | 'PAID' | 'VOID';

export type AdjustmentReason =
  | 'DAMAGE'
  | 'LOSS'
  | 'THEFT'
  | 'COUNT_CORRECTION'
  | 'EXPIRY'
  | 'OTHER';

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  _count?: { products: number };
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  unit: string;
  costPrice: string;
  sellPrice: string;
  reorderPoint: string;
  isActive: boolean;
  categoryId: string | null;
  category?: Category | null;
  createdAt: string;
  updatedAt: string;
}

export interface Partner {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  taxNumber: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type Supplier = Partner;
export type Customer = Partner;

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  address: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryBalance {
  id: string;
  productId: string;
  warehouseId: string;
  quantity: string;
  updatedAt: string;
  product?: Product;
  warehouse?: Warehouse;
}

export type MovementType =
  | 'PO_RECEIPT'
  | 'SALE_ISSUE'
  | 'ADJUSTMENT_IN'
  | 'ADJUSTMENT_OUT'
  | 'TRANSFER_OUT'
  | 'TRANSFER_IN';

export interface StockMovement {
  id: string;
  productId: string;
  warehouseId: string;
  type: MovementType;
  quantity: string;
  unitCost: string;
  referenceType: string;
  referenceId: string;
  note: string | null;
  createdAt: string;
  product?: Product;
  warehouse?: Warehouse;
}

export interface PurchaseOrderLine {
  id: string;
  purchaseOrderId: string;
  productId: string;
  quantity: string;
  receivedQty: string;
  unitCost: string;
  discountPct: string;
  taxRate: string;
  lineSubtotal: string;
  taxAmount: string;
  lineTotal: string;
  product?: Product;
}

export interface PurchaseOrder {
  id: string;
  number: string;
  status: PurchaseOrderStatus;
  supplierId: string;
  orderDate: string;
  expectedDate: string | null;
  notes: string | null;
  subtotal: string;
  taxTotal: string;
  total: string;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  supplier?: Supplier;
  lines?: PurchaseOrderLine[];
}

export interface SalesOrderLine {
  id: string;
  salesOrderId: string;
  productId: string;
  quantity: string;
  shippedQty: string;
  invoicedQty: string;
  unitPrice: string;
  discountPct: string;
  taxRate: string;
  lineSubtotal: string;
  taxAmount: string;
  lineTotal: string;
  product?: Product;
}

export interface SalesOrder {
  id: string;
  number: string;
  status: SalesOrderStatus;
  customerId: string;
  orderDate: string;
  notes: string | null;
  subtotal: string;
  taxTotal: string;
  total: string;
  createdAt: string;
  updatedAt: string;
  customer?: Customer;
  lines?: SalesOrderLine[];
}

export interface InvoiceLine {
  id: string;
  invoiceId: string;
  salesOrderLineId: string;
  productId: string;
  quantity: string;
  unitPrice: string;
  discountPct: string;
  taxRate: string;
  lineSubtotal: string;
  taxAmount: string;
  lineTotal: string;
  product?: Product;
}

export interface Invoice {
  id: string;
  number: string;
  salesOrderId: string;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string | null;
  notes: string | null;
  subtotal: string;
  taxTotal: string;
  total: string;
  createdAt: string;
  updatedAt: string;
  salesOrder?: SalesOrder;
  lines?: InvoiceLine[];
}

// --- Reports ---

export interface DashboardSummary {
  activeProducts: number;
  openPurchaseOrders: number;
  openSalesOrders: number;
  unpaidInvoices: number;
  lowStockCount: number;
  inventoryValue: number;
}

export interface LowStockItem {
  productId: string;
  sku: string;
  name: string;
  reorderPoint: number;
  onHand: number;
}

export interface ValuationItem {
  productId: string;
  sku: string;
  name: string;
  costPrice: number;
  onHand: number;
  value: number;
}

export interface Valuation {
  items: ValuationItem[];
  totalValue: number;
}

export interface SalesSummary {
  from: string;
  to: string;
  invoicedTotal: number;
  invoiceCount: number;
  paidTotal: number;
  paidCount: number;
}
