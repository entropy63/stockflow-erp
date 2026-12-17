import { useState } from 'react';
import { api } from '../lib/api';
import { useAction } from '../lib/useResource';
import { useAuth } from '../auth/AuthContext';
import { CrudPage, type Column } from '../components/CrudPage';
import { FormModal } from '../components/Modal';
import { Badge } from '../components/ui';
import { Field, Input, Select } from '../components/form';
import { date, humanize } from '../lib/format';
import type { Role, User } from '../types';

const ROLES: Role[] = ['ADMIN', 'MANAGER', 'PURCHASING', 'WAREHOUSE', 'SALES', 'VIEWER'];
const roleOptions = ROLES.map((r) => ({ value: r, label: humanize(r) }));

function UserForm({ initial, onClose }: { initial: User | null; onClose: () => void }) {
  const [form, setForm] = useState({
    name: initial?.name ?? '',
    email: initial?.email ?? '',
    password: '',
    role: initial?.role ?? ('VIEWER' as Role),
    isActive: initial ? String(initial.isActive) : 'true',
  });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = useAction(
    (body: Record<string, unknown>) =>
      initial ? api.patch(`/users/${initial.id}`, body) : api.post('/users', body),
    { invalidate: ['users'], success: initial ? 'User updated' : 'User created' },
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const body: Record<string, unknown> = { name: form.name.trim(), role: form.role };
    if (initial) {
      body.isActive = form.isActive === 'true';
      if (form.password) body.password = form.password;
    } else {
      body.email = form.email.trim();
      body.password = form.password;
    }
    try {
      await save.mutateAsync(body);
      onClose();
    } catch {
      /* toast shown by useAction */
    }
  }

  return (
    <FormModal
      title={initial ? 'Edit user' : 'New user'}
      formId="user-form"
      busy={save.isPending}
      onClose={onClose}
    >
      <form id="user-form" onSubmit={onSubmit}>
        <div className="form-grid">
          <Field label="Name" full>
            <Input value={form.name} onChange={set('name')} required autoFocus />
          </Field>
          <Field label="Email" full>
            <Input
              type="email"
              value={form.email}
              onChange={set('email')}
              required={!initial}
              disabled={!!initial}
            />
          </Field>
          <Field
            label={initial ? 'New password' : 'Password'}
            hint={initial ? 'Leave blank to keep current' : 'At least 8 characters'}
          >
            <Input
              type="password"
              value={form.password}
              onChange={set('password')}
              required={!initial}
              minLength={8}
              autoComplete="new-password"
            />
          </Field>
          <Field label="Role">
            <Select value={form.role} onChange={set('role')} options={roleOptions} />
          </Field>
          {initial && (
            <Field label="Status">
              <Select
                value={form.isActive}
                onChange={set('isActive')}
                options={[
                  { value: 'true', label: 'Active' },
                  { value: 'false', label: 'Inactive' },
                ]}
              />
            </Field>
          )}
        </div>
      </form>
    </FormModal>
  );
}

const columns: Column<User>[] = [
  { header: 'Name', render: (u) => <strong>{u.name}</strong> },
  { header: 'Email', render: (u) => u.email },
  { header: 'Role', render: (u) => <Badge tone="info">{humanize(u.role)}</Badge> },
  {
    header: 'Status',
    render: (u) => (
      <Badge tone={u.isActive ? 'success' : 'neutral'}>{u.isActive ? 'Active' : 'Inactive'}</Badge>
    ),
  },
  { header: 'Joined', render: (u) => date(u.createdAt) },
];

export function UsersPage() {
  const { can } = useAuth();
  const canWrite = can('user:write');
  const [role, setRole] = useState('');

  return (
    <CrudPage<User>
      title="Users"
      subtitle="Team members and their roles"
      entityLabel="user"
      queryKey="users"
      endpoint="/users"
      columns={columns}
      getId={(u) => u.id}
      canWrite={canWrite}
      searchable
      searchPlaceholder="Search users…"
      extraQuery={role ? { role } : undefined}
      filters={
        <Select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder="All roles"
          options={roleOptions}
        />
      }
      renderForm={(editing, close) => <UserForm initial={editing} onClose={close} />}
    />
  );
}
