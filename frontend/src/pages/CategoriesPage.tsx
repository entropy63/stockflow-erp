import { useState } from 'react';
import { api } from '../lib/api';
import { useAction } from '../lib/useResource';
import { useAuth } from '../auth/AuthContext';
import { CrudPage, type Column } from '../components/CrudPage';
import { FormModal } from '../components/Modal';
import { Field, Input } from '../components/form';
import { date } from '../lib/format';
import type { Category } from '../types';

const columns: Column<Category>[] = [
  { header: 'Name', render: (c) => <strong>{c.name}</strong> },
  { header: 'Products', render: (c) => c._count?.products ?? 0, className: 'num' },
  { header: 'Created', render: (c) => date(c.createdAt) },
];

function CategoryForm({ initial, onClose }: { initial: Category | null; onClose: () => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const save = useAction(
    (body: { name: string }) =>
      initial ? api.patch(`/categories/${initial.id}`, body) : api.post('/categories', body),
    { invalidate: ['categories'], success: initial ? 'Category updated' : 'Category created' },
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await save.mutateAsync({ name: name.trim() });
      onClose();
    } catch {
      /* toast shown by useAction */
    }
  }

  return (
    <FormModal
      title={initial ? 'Edit category' : 'New category'}
      formId="category-form"
      busy={save.isPending}
      onClose={onClose}
    >
      <form id="category-form" onSubmit={onSubmit}>
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
        </Field>
      </form>
    </FormModal>
  );
}

export function CategoriesPage() {
  const { can } = useAuth();
  const canWrite = can('product:write');
  const del = (c: Category) => api.del(`/categories/${c.id}`);

  return (
    <CrudPage<Category>
      title="Categories"
      subtitle="Organize your catalog"
      entityLabel="category"
      queryKey="categories"
      endpoint="/categories"
      columns={columns}
      getId={(c) => c.id}
      canWrite={canWrite}
      searchable
      searchPlaceholder="Search categories…"
      renderForm={(editing, close) => <CategoryForm initial={editing} onClose={close} />}
      onDelete={canWrite ? del : undefined}
      deleteLabel={(c) => c.name}
    />
  );
}
