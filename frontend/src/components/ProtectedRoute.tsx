import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Spinner, EmptyState } from './ui';
import type { Permission } from '../lib/permissions';

// Gates the whole authenticated app: waits for the boot check, then either
// renders children or bounces to the login screen.
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner center />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

// Gates a single route by permission. The nav already hides links a role can't
// use; this stops direct URL access to the same pages.
export function RequirePermission({
  permission,
  children,
}: {
  permission: Permission;
  children: ReactNode;
}) {
  const { can } = useAuth();
  if (!can(permission)) {
    return (
      <EmptyState
        icon="🔒"
        title="No access"
        message="Your role doesn't have permission to view this page."
      />
    );
  }
  return <>{children}</>;
}
