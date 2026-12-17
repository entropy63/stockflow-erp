import { useState } from 'react';
import { api } from '../lib/api';
import { useAction } from '../lib/useResource';
import { useAuth } from '../auth/AuthContext';
import { CrudPage, type Column } from '../components/CrudPage';
import { FormModal } from '../components/Modal';
import { Badge } from '../components/ui';
import { Field, Input, Select } from '../components/form';
import type { Warehouse } from '../types';

function WarehouseForm({ initial, onClose }: { initial: Warehouse | null; onClose: () => void }) {
  const [form, setForm] = useState({
    code: initial?.code ?? '',
    name: initial?.name ?? '',
    address: initial?.address ?? '',
    isActive: initial ? String(initial.isActive) : 'true',
  });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = useAction(
    (body: Record<string, unknown>) =>
      initial ? api.patch(`/warehouses/${initial.id}`, body) : api.post('/warehouses', body),
    { invalidate: ['warehouses'], success: initial ? 'Warehouse updated' : 'Warehouse created' },
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const body: Record<string, unknown> = {
      code: form.code.trim(),
      name: form.name.trim(),
      address: form.address.trim() || null,
    };
    if (initial) body.isActive = form.isActive === 'true';
    try {
      await save.mutateAsync(body);
      onClose();
    } catch {
      /* toast shown by useAction */
    }
  }

  return (
    <FormModal
      title={initial ? 'Edit warehouse' : 'New warehouse'}
      formId="warehouse-form"
      busy={save.isPending}
      onClose={onClose}
    >
      <form id="warehouse-form" onSubmit={onSubmit}>
        <div className="form-grid">
          <Field label="Code" hint="Short unique code, e.g. MAIN">
            <Input value={form.code} onChange={set('code')} required autoFocus />
          </Field>
          <Field label="Name">
            <Input value={form.name} onChange={set('name')} required />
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
          <Field label="Address" full>
            <Input value={form.address} onChange={set('address')} />
          </Field>
        </div>
      </form>
    </FormModal>
  );
}

const columns: Column<Warehouse>[] = [
  { header: 'Code', render: (w) => <span className="mono">{w.code}</span> },
  { header: 'Name', render: (w) => <strong>{w.name}</strong> },
  { header: 'Address', render: (w) => w.address || <span className="subtle">—</span> },
  {
    header: 'Status',
    render: (w) => (
      <Badge tone={w.isActive ? 'success' : 'neutral'}>{w.isActive ? 'Active' : 'Inactive'}</Badge>
    ),
  },
];

export function WarehousesPage() {
  const { can } = useAuth();
  const canWrite = can('warehouse:write');

  return (
    <CrudPage<Warehouse>
      title="Warehouses"
      subtitle="Locations that hold stock"
      entityLabel="warehouse"
      queryKey="warehouses"
      endpoint="/warehouses"
      columns={columns}
      getId={(w) => w.id}
      canWrite={canWrite}
      searchable
      searchPlaceholder="Search warehouses…"
      renderForm={(editing, close) => <WarehouseForm initial={editing} onClose={close} />}
      onDelete={canWrite ? (w) => api.del(`/warehouses/${w.id}`) : undefined}
      deleteLabel={(w) => w.name}
    />
  );
}
