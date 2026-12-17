import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import type { Permission } from '../lib/permissions';
import { useLowStock } from '../lib/useLowStock';

interface NavItem {
  to: string;
  label: string;
  icon: string;
  permission: Permission;
  lowStockBadge?: boolean;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

const NAV: NavGroup[] = [
  {
    heading: 'Overview',
    items: [{ to: '/', label: 'Dashboard', icon: '▧', permission: 'report:read' }],
  },
  {
    heading: 'Catalog',
    items: [
      { to: '/products', label: 'Products', icon: '📦', permission: 'product:read' },
      { to: '/categories', label: 'Categories', icon: '🏷️', permission: 'product:read' },
    ],
  },
  {
    heading: 'Partners',
    items: [
      { to: '/suppliers', label: 'Suppliers', icon: '🚚', permission: 'partner:read' },
      { to: '/customers', label: 'Customers', icon: '👥', permission: 'partner:read' },
    ],
  },
  {
    heading: 'Inventory',
    items: [
      { to: '/warehouses', label: 'Warehouses', icon: '🏬', permission: 'warehouse:read' },
      { to: '/inventory', label: 'Stock', icon: '📊', permission: 'inventory:read', lowStockBadge: true },
    ],
  },
  {
    heading: 'Operations',
    items: [
      { to: '/purchase-orders', label: 'Purchase Orders', icon: '🛒', permission: 'purchase:read' },
      { to: '/sales-orders', label: 'Sales Orders', icon: '💼', permission: 'sales:read' },
      { to: '/invoices', label: 'Invoices', icon: '🧾', permission: 'sales:read' },
    ],
  },
  {
    heading: 'Admin',
    items: [
      { to: '/reports', label: 'Reports', icon: '📈', permission: 'report:read', lowStockBadge: true },
      { to: '/users', label: 'Users', icon: '⚙️', permission: 'user:read' },
    ],
  },
];

function initials(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function Layout() {
  const { user, logout, can } = useAuth();
  const lowStock = useLowStock(Boolean(user) && can('report:read'));
  const lowCount = lowStock.data?.items.length ?? 0;
  if (!user) return null;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar__brand">
          <span className="sidebar__brand-mark">◆</span>
          StockFlow
        </div>
        <nav className="sidebar__nav">
          {NAV.map((group) => {
            const items = group.items.filter((i) => can(i.permission));
            if (items.length === 0) return null;
            return (
              <div key={group.heading}>
                <div className="sidebar__section">{group.heading}</div>
                {items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`}
                  >
                    <span className="nav-link__icon">{item.icon}</span>
                    {item.label}
                    {item.lowStockBadge && lowCount > 0 && (
                      <span className="nav-badge" title={`${lowCount} product(s) at or below reorder point`}>
                        {lowCount}
                      </span>
                    )}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="sidebar__footer">
          <div className="user-chip">
            <div className="user-chip__avatar">{initials(user.name)}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="user-chip__name">{user.name}</div>
              <div className="user-chip__role">{user.role}</div>
            </div>
            <button className="btn btn--ghost btn--sm" onClick={logout} title="Sign out">
              ⎋
            </button>
          </div>
        </div>
      </aside>
      <div className="main">
        <div className="content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
