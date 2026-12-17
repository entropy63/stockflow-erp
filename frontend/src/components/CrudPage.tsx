import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Query } from '../lib/api';
import { useList, useAction } from '../lib/useResource';
import { PageHeader, Card, Button, Spinner, ErrorState, EmptyState, Pagination } from './ui';
import { Input } from './form';
import { ConfirmModal } from './Modal';

export interface Column<T> {
  header: string;
  render: (item: T) => ReactNode;
  className?: string;
}

interface CrudPageProps<T> {
  title: string;
  subtitle?: string;
  entityLabel: string; // singular, e.g. "product"
  queryKey: string;
  endpoint: string;
  columns: Column<T>[];
  getId: (item: T) => string;
  canWrite: boolean;
  newLabel?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  filters?: ReactNode;
  extraQuery?: Query; // parent-controlled filter params
  // Returns a self-contained modal (title/footer included). `editing` is null
  // when creating. Call `close` after a successful save.
  renderForm?: (editing: T | null, close: () => void) => ReactNode;
  onDelete?: (item: T) => Promise<unknown>;
  deleteLabel?: (item: T) => string;
  rowActions?: (item: T) => ReactNode;
  onRowClick?: (item: T) => void;
}

export function CrudPage<T>({
  title,
  subtitle,
  entityLabel,
  queryKey,
  endpoint,
  columns,
  getId,
  canWrite,
  newLabel,
  searchable,
  searchPlaceholder,
  filters,
  extraQuery,
  renderForm,
  onDelete,
  deleteLabel,
  rowActions,
  onRowClick,
}: CrudPageProps<T>) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<T | null>(null);
  const [deleting, setDeleting] = useState<T | null>(null);

  // Reset to page 1 whenever the search or an external filter changes.
  const filterKey = JSON.stringify(extraQuery ?? {});
  useEffect(() => {
    setPage(1);
  }, [search, filterKey]);

  const query: Query = { page, pageSize: 20, ...extraQuery };
  if (searchable && search) query.search = search;

  const { data, isLoading, isError, error } = useList<T>(queryKey, endpoint, query);

  const del = useAction((item: T) => onDelete!(item), {
    invalidate: [queryKey],
    success: `${cap(entityLabel)} deleted`,
  });

  const showActions = Boolean(renderForm || onDelete || rowActions);

  function openCreate() {
    setEditing(null);
    setModalOpen(true);
  }
  function openEdit(item: T) {
    setEditing(item);
    setModalOpen(true);
  }
  async function confirmDelete() {
    if (!deleting) return;
    await del.mutateAsync(deleting);
    setDeleting(null);
  }

  return (
    <div>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          canWrite && renderForm ? (
            <Button variant="primary" onClick={openCreate}>
              + {newLabel ?? `New ${entityLabel}`}
            </Button>
          ) : undefined
        }
      />

      {(searchable || filters) && (
        <div className="filter-bar">
          {searchable && (
            <Input
              placeholder={searchPlaceholder ?? 'Search…'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          )}
          {filters}
        </div>
      )}

      <Card>
        {isLoading ? (
          <Spinner center />
        ) : isError ? (
          <ErrorState message={error instanceof Error ? error.message : 'Failed to load'} />
        ) : !data || data.data.length === 0 ? (
          <EmptyState
            title={`No ${entityLabel}s yet`}
            message={
              search ? 'No results match your search.' : `Get started by adding a ${entityLabel}.`
            }
            action={
              canWrite && renderForm && !search ? (
                <Button variant="primary" onClick={openCreate}>
                  + {newLabel ?? `New ${entityLabel}`}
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
                    {columns.map((c) => (
                      <th key={c.header} className={c.className}>
                        {c.header}
                      </th>
                    ))}
                    {showActions && <th className="right">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((item) => (
                    <tr
                      key={getId(item)}
                      className={onRowClick ? 'clickable' : undefined}
                      onClick={onRowClick ? () => onRowClick(item) : undefined}
                    >
                      {columns.map((c) => (
                        <td key={c.header} className={c.className}>
                          {c.render(item)}
                        </td>
                      ))}
                      {showActions && (
                        <td className="right nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
                            {rowActions?.(item)}
                            {canWrite && renderForm && (
                              <Button size="sm" onClick={() => openEdit(item)}>
                                Edit
                              </Button>
                            )}
                            {canWrite && onDelete && (
                              <Button size="sm" variant="ghost" onClick={() => setDeleting(item)}>
                                Delete
                              </Button>
                            )}
                          </div>
                        </td>
                      )}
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

      {modalOpen && renderForm?.(editing, () => setModalOpen(false))}

      {deleting && (
        <ConfirmModal
          title={`Delete ${entityLabel}`}
          message={
            <>
              Delete <strong>{deleteLabel ? deleteLabel(deleting) : entityLabel}</strong>? This
              can't be undone.
            </>
          }
          confirmLabel="Delete"
          danger
          busy={del.isPending}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
