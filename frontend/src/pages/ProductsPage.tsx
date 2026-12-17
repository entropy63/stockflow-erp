import { useState } from 'react';
import { api } from '../lib/api';
import { useAction, useOptions } from '../lib/useResource';
import { useAuth } from '../auth/AuthContext';
import { CrudPage, type Column } from '../components/CrudPage';
import { FormModal } from '../components/Modal';
import { Badge } from '../components/ui';
import { Field, Input, Select, Textarea } from '../components/form';
import { money, qty } from '../lib/format';
import type { Category, Product } from '../types';

function ProductForm({
  initial,
  categories,
  onClose,
}: {
  initial: Product | null;
  categories: Category[];
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    sku: initial?.sku ?? '',
    name: initial?.name ?? '',
    description: initial?.description ?? '',
    unit: initial?.unit ?? 'unit',
    costPrice: initial?.costPrice ?? '0',
    sellPrice: initial?.sellPrice ?? '0',
    reorderPoint: initial?.reorderPoint ?? '0',
    categoryId: initial?.categoryId ?? '',
    isActive: initial ? String(initial.isActive) : 'true',
  });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = useAction(
    (body: Record<string, unknown>) =>
      initial ? api.patch(`/products/${initial.id}`, body) : api.post('/products', body),
    { invalidate: ['products'], success: initial ? 'Product updated' : 'Product created' },
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const body: Record<string, unknown> = {
      sku: form.sku.trim(),
      name: form.name.trim(),
      description: form.description.trim() || null,
      unit: form.unit.trim() || 'unit',
      costPrice: form.costPrice,
      sellPrice: form.sellPrice,
      reorderPoint: form.reorderPoint,
      categoryId: form.categoryId || null,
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
      title={initial ? 'Edit product' : 'New product'}
      formId="product-form"
      busy={save.isPending}
      onClose={onClose}
      wide
    >
      <form id="product-form" onSubmit={onSubmit}>
        <div className="form-grid">
          <Field label="SKU">
            <Input value={form.sku} onChange={set('sku')} required autoFocus />
          </Field>
          <Field label="Unit" hint="e.g. unit, box, kg">
            <Input value={form.unit} onChange={set('unit')} />
          </Field>
          <Field label="Name" full>
            <Input value={form.name} onChange={set('name')} required />
          </Field>
          <Field label="Cost price">
            <Input type="number" step="0.01" min="0" value={form.costPrice} onChange={set('costPrice')} />
          </Field>
          <Field label="Sell price">
            <Input type="number" step="0.01" min="0" value={form.sellPrice} onChange={set('sellPrice')} />
          </Field>
          <Field label="Reorder point" hint="Flag as low stock at/below this">
            <Input
              type="number"
              step="0.001"
              min="0"
              value={form.reorderPoint}
              onChange={set('reorderPoint')}
            />
          </Field>
          <Field label="Category">
            <Select
              value={form.categoryId}
              onChange={set('categoryId')}
              placeholder="No category"
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
            />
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
          <Field label="Description" full>
            <Textarea value={form.description} onChange={set('description')} />
          </Field>
        </div>
      </form>
    </FormModal>
  );
}

export function ProductsPage() {
  const { can } = useAuth();
  const canWrite = can('product:write');
  const [categoryId, setCategoryId] = useState('');
  const { data: categoriesData } = useOptions<Category>('categories', '/categories');
  const categories = categoriesData?.data ?? [];

  const columns: Column<Product>[] = [
    { header: 'SKU', render: (p) => <span className="mono">{p.sku}</span> },
    {
      header: 'Name',
      render: (p) => (
        <div>
          <strong>{p.name}</strong>
          {p.category && <div className="subtle" style={{ fontSize: 12 }}>{p.category.name}</div>}
        </div>
      ),
    },
    { header: 'Cost', render: (p) => money(p.costPrice), className: 'num' },
    { header: 'Sell', render: (p) => money(p.sellPrice), className: 'num' },
    { header: 'Reorder pt', render: (p) => qty(p.reorderPoint), className: 'num' },
    {
      header: 'Status',
      render: (p) => (
        <Badge tone={p.isActive ? 'success' : 'neutral'}>{p.isActive ? 'Active' : 'Inactive'}</Badge>
      ),
    },
  ];

  return (
    <CrudPage<Product>
      title="Products"
      subtitle="Your product catalog"
      entityLabel="product"
      queryKey="products"
      endpoint="/products"
      columns={columns}
      getId={(p) => p.id}
      canWrite={canWrite}
      searchable
      searchPlaceholder="Search by name or SKU…"
      extraQuery={categoryId ? { categoryId } : undefined}
      filters={
        <Select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          placeholder="All categories"
          options={categories.map((c) => ({ value: c.id, label: c.name }))}
        />
      }
      renderForm={(editing, close) => (
        <ProductForm initial={editing} categories={categories} onClose={close} />
      )}
      onDelete={canWrite ? (p) => api.del(`/products/${p.id}`) : undefined}
      deleteLabel={(p) => p.name}
    />
  );
}
