import type { Role } from '../types';

// Mirrors the backend ROLE_PERMISSIONS map. The server is the source of truth
// and enforces every rule; this copy only lets the UI hide or disable actions a
// role can't perform, so users don't hit avoidable 403s.

export const PERMISSIONS = [
  'user:read',
  'user:write',
  'product:read',
  'product:write',
  'partner:read',
  'partner:write',
  'warehouse:read',
  'warehouse:write',
  'inventory:read',
  'inventory:adjust',
  'inventory:transfer',
  'purchase:read',
  'purchase:write',
  'purchase:approve',
  'purchase:receive',
  'sales:read',
  'sales:write',
  'sales:ship',
  'sales:invoice',
  'report:read',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const READ_ONLY: Permission[] = [
  'user:read',
  'product:read',
  'partner:read',
  'warehouse:read',
  'inventory:read',
  'purchase:read',
  'sales:read',
  'report:read',
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  ADMIN: [...PERMISSIONS],
  MANAGER: [
    'user:read',
    'product:read',
    'product:write',
    'partner:read',
    'partner:write',
    'warehouse:read',
    'warehouse:write',
    'inventory:read',
    'inventory:adjust',
    'inventory:transfer',
    'purchase:read',
    'purchase:write',
    'purchase:approve',
    'purchase:receive',
    'sales:read',
    'sales:write',
    'sales:ship',
    'sales:invoice',
    'report:read',
  ],
  PURCHASING: [
    'product:read',
    'partner:read',
    'partner:write',
    'warehouse:read',
    'inventory:read',
    'purchase:read',
    'purchase:write',
    'purchase:receive',
    'report:read',
  ],
  WAREHOUSE: [
    'product:read',
    'partner:read',
    'warehouse:read',
    'inventory:read',
    'inventory:adjust',
    'inventory:transfer',
    'purchase:read',
    'purchase:receive',
    'sales:read',
    'sales:ship',
    'report:read',
  ],
  SALES: [
    'product:read',
    'partner:read',
    'partner:write',
    'warehouse:read',
    'inventory:read',
    'sales:read',
    'sales:write',
    'sales:invoice',
    'report:read',
  ],
  VIEWER: READ_ONLY,
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}
