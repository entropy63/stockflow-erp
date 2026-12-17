import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Query } from '../lib/api';
import { useList } from '../lib/useResource';
import { useAuth } from '../auth/AuthContext';
import {
  PageHeader,
  Card,
  Button,
  Spinner,
  ErrorState,
  EmptyState,
  StatusBadge,
  Pagination,
} from './ui';
import { ListFilters } from './ListFilters';
import { EMPTY_FILTERS, filtersToQuery, hasFilters, type ListFilterValues } from '../lib/listFilters';
import { OrderForm } from './OrderForm';
import { money, date } from '../lib/format';
import type {
  PurchaseOrder,
  SalesOrder,
  PurchaseOrderStatus,
  SalesOrderStatus,
} from '../types';
import type { Permission } from '../lib/permissions';

type Mode = 'purchase' | 'sales';
type Order = PurchaseOrder | SalesOrder;

const PURCHASE_STATUSES: PurchaseOrderStatus[] = [
  'DRAFT',
  'SUBMITTED',
  'APPROVED',
  'PARTIALLY_RECEIVED',
  'RECEIVED',
  'CLOSED',
  'CANCELLED',
];
const SALES_STATUSES: SalesOrderStatus[] = [
  'DRAFT',
  'CONFIRMED',
  'PARTIALLY_SHIPPED',
  'SHIPPED',
  'INVOICED',
  'CLOSED',
  'CANCELLED',
];

interface ListConfig {
  title: string;
  subtitle: string;
  entity: string;
  queryKey: string;
  endpoint: string;
  partnerHeader: string;
  writePerm: Permission;
  newLabel: string;
  statuses: string[];
  detailPath: (id: string) => string;
  partnerName: (order: Order) => string | undefined;
}

const CONFIG: Record<Mode, ListConfig> = {
  purchase: {
    title: 'Purchase orders',
    subtitle: 'Restock from your suppliers',
    entity: 'purchase order',
    queryKey: 'purchase-orders',
    endpoint: '/purchase-orders',
    partnerHeader: 'Supplier',
    writePerm: 'purchase:write',
    newLabel: 'New purchase order',
    statuses: PURCHASE_STATUSES,
    detailPath: (id) => `/purchase-orders/${id}`,
    partnerName: (o) => (o as PurchaseOrder).supplier?.name,
  },
  sales: {
    title: 'Sales orders',
    subtitle: 'Fulfil orders for your customers',
    entity: 'sales order',
    queryKey: 'sales-orders',
    endpoint: '/sales-orders',
    partnerHeader: 'Customer',
    writePerm: 'sales:write',
    newLabel: 'New sales order',
    statuses: SALES_STATUSES,
    detailPath: (id) => `/sales-orders/${id}`,
    partnerName: (o) => (o as SalesOrder).customer?.name,
  },
};

export function OrderListPage({ mode }: { mode: Mode }) {
  const cfg = CONFIG[mode];
  const { can } = useAuth();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [filters, setFiltersState] = useState<ListFilterValues>(EMPTY_FILTERS);
  const setFilters = useCallback((next: ListFilterValues) => setFiltersState(next), []);
  const [creating, setCreating] = useState(false);

  const canWrite = can(cfg.writePerm);

  const query: Query = { page, pageSize: 20, ...filtersToQuery(filters) };

  const { data, isLoading, isError, error } = useList<Order>(cfg.queryKey, cfg.endpoint, query);

  return (
    <div>
      <PageHeader
        title={cfg.title}
        subtitle={cfg.subtitle}
        actions={
          canWrite ? (
            <Button variant="primary" onClick={() => setCreating(true)}>
              + {cfg.newLabel}
            </Button>
          ) : undefined
        }
      />

      <ListFilters
        value={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        statuses={cfg.statuses}
        searchPlaceholder={`Search by number or ${cfg.partnerHeader.toLowerCase()}…`}
      />

      <Card>
        {isLoading ? (
          <Spinner center />
        ) : isError ? (
          <ErrorState message={error instanceof Error ? error.message : 'Failed to load'} />
        ) : !data || data.data.length === 0 ? (
          <EmptyState
            title={`No ${cfg.entity}s yet`}
            message={hasFilters(filters) ? 'No orders match these filters.' : `Get started by creating a ${cfg.entity}.`}
            action={
              canWrite && !hasFilters(filters) ? (
                <Button variant="primary" onClick={() => setCreating(true)}>
                  + {cfg.newLabel}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Number</th>
                    <th>{cfg.partnerHeader}</th>
                    <th>Status</th>
                    <th>Order date</th>
                    <th className="num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((o) => (
                    <tr
                      key={o.id}
                      className="clickable"
                      onClick={() => navigate(cfg.detailPath(o.id))}
                    >
                      <td className="mono">
                        <span className="link">{o.number}</span>
                      </td>
                      <td>{cfg.partnerName(o) ?? '—'}</td>
                      <td>
                        <StatusBadge status={o.status} />
                      </td>
                      <td className="nowrap">{date(o.orderDate)}</td>
                      <td className="num">{money(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              total={data.meta.total}
              onChange={setPage}
            />
          </>
        )}
      </Card>

      {creating && <OrderForm mode={mode} initial={null} onClose={() => setCreating(false)} />}
    </div>
  );
}
