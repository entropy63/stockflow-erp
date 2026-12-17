import { useState } from 'react';
import { api } from '../lib/api';
import { useAction } from '../lib/useResource';
import { useAuth } from '../auth/AuthContext';
import { CrudPage, type Column } from './CrudPage';
import { FormModal } from './Modal';
import { Badge } from './ui';
import { Field, Input, Select } from './form';
import type { Partner } from '../types';

interface PartnerConfig {
  entityLabel: string; // "supplier"
  title: string;
  subtitle: string;
  queryKey: string;
  endpoint: string;
}

function PartnerForm({
  config,
  initial,
  onClose,
}: {
  config: PartnerConfig;
  initial: Partner | null;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    name: initial?.name ?? '',
    email: initial?.email ?? '',
    phone: initial?.phone ?? '',
    address: initial?.address ?? '',
    taxNumber: initial?.taxNumber ?? '',
    isActive: initial ? String(initial.isActive) : 'true',
  });

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = useAction(
    (body: Record<string, unknown>) =>
      initial ? api.patch(`${config.endpoint}/${initial.id}`, body) : api.post(config.endpoint, body),
    {
      invalidate: [config.queryKey],
      success: initial ? `${cap(config.entityLabel)} updated` : `${cap(config.entityLabel)} created`,
    },
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Send null (not '') for cleared optional fields so the API stores absence.
    const body: Record<string, unknown> = {
      name: form.name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      address: form.address.trim() || null,
      taxNumber: form.taxNumber.trim() || null,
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
      title={initial ? `Edit ${config.entityLabel}` : `New ${config.entityLabel}`}
      formId="partner-form"
      busy={save.isPending}
      onClose={onClose}
    >
      <form id="partner-form" onSubmit={onSubmit}>
        <div className="form-grid">
          <Field label="Name" full>
            <Input value={form.name} onChange={set('name')} required autoFocus />
          </Field>
          <Field label="Email">
            <Input type="email" value={form.email} onChange={set('email')} />
          </Field>
          <Field label="Phone">
            <Input value={form.phone} onChange={set('phone')} />
          </Field>
          <Field label="Tax number">
            <Input value={form.taxNumber} onChange={set('taxNumber')} />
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

// Builds a complete partner CRUD page (used by both Suppliers and Customers).
export function PartnerPage({ config }: { config: PartnerConfig }) {
  const { can } = useAuth();
  const canWrite = can('partner:write');
  const [active, setActive] = useState('');

  const columns: Column<Partner>[] = [
    { header: 'Name', render: (p) => <strong>{p.name}</strong> },
    { header: 'Email', render: (p) => p.email || <span className="subtle">—</span> },
    { header: 'Phone', render: (p) => p.phone || <span className="subtle">—</span> },
    {
      header: 'Status',
      render: (p) => (
        <Badge tone={p.isActive ? 'success' : 'neutral'}>{p.isActive ? 'Active' : 'Inactive'}</Badge>
      ),
    },
  ];

  return (
    <CrudPage<Partner>
      title={config.title}
      subtitle={config.subtitle}
      entityLabel={config.entityLabel}
      queryKey={config.queryKey}
      endpoint={config.endpoint}
      columns={columns}
      getId={(p) => p.id}
      canWrite={canWrite}
      searchable
      searchPlaceholder={`Search ${config.entityLabel}s…`}
      extraQuery={active ? { isActive: active } : undefined}
      filters={
        <Select
          value={active}
          onChange={(e) => setActive(e.target.value)}
          placeholder="All statuses"
          options={[
            { value: 'true', label: 'Active only' },
            { value: 'false', label: 'Inactive only' },
          ]}
        />
      }
      renderForm={(editing, close) => (
        <PartnerForm config={config} initial={editing} onClose={close} />
      )}
      onDelete={canWrite ? (p) => api.del(`${config.endpoint}/${p.id}`) : undefined}
      deleteLabel={(p) => p.name}
    />
  );
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
