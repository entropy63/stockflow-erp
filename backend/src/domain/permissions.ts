import { Role } from '@prisma/client';

// Code-level permission map. Each user has exactly one Role (Prisma enum); the
// role expands to a set of fine-grained permissions checked by the `authorize`
// middleware. Keeping this in code (not the DB) makes the policy reviewable and
// versioned alongside the routes it protects.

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

const ALL: Permission[] = [...PERMISSIONS];

const READ_ONLY: Permission[] = PERMISSIONS.filter((p) => p.endsWith(':read'));

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  ADMIN: ALL,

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
    'report:read',
  ],

  WAREHOUSE: [
    'product:read',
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
    'inventory:read',
    'sales:read',
    'sales:write',
    'sales:invoice',
    'report:read',
  ],

  VIEWER: READ_ONLY,
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
