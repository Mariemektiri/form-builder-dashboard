'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiClock, FiEdit2, FiEdit3, FiEye, FiFileText, FiInbox, FiPlus, FiTrash2 } from 'react-icons/fi';
import { Alert, EmptyState, ErrorState, Modal, PageHeader, SearchInput, Spinner, button, formatDate } from '@/components/ui';
import { apiFetch } from '@/lib/api';

interface FormSummary {
  id: number;
  title: string;
  description: string | null;
  createdAt?: string;
  responseCount: number;
  lastResponse: string | null;
}

type Mode = 'manage' | 'fill' | 'review';

const COPY: Record<Mode, { title: string; description: string }> = {
  manage: { title: 'Forms', description: 'Create, edit and organise the forms your team uses.' },
  fill: { title: 'Forms', description: 'Pick a form to fill in for a client, or check its responses.' },
  review: { title: 'Forms', description: 'Review submitted responses and update their status.' },
};

export default function FormsLibrary({ mode }: Readonly<{ mode: Mode }>) {
  const [forms, setForms] = useState<FormSummary[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [toDelete, setToDelete] = useState<FormSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await apiFetch('/api/forms');
      if (!res.ok) throw new Error();
      setForms(await res.json());
    } catch {
      setError('Unable to load forms.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!forms || !q) return forms ?? [];
    return forms.filter((f) => f.title.toLowerCase().includes(q) || (f.description ?? '').toLowerCase().includes(q));
  }, [forms, query]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      const res = await apiFetch(`/api/forms/${toDelete.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      setForms((list) => list?.filter((f) => f.id !== toDelete.id) ?? null);
      setNotice(`“${toDelete.title}” was deleted.`);
      setToDelete(null);
    } catch {
      setError('The form could not be deleted.');
    } finally {
      setDeleting(false);
    }
  };

  const copy = COPY[mode];
  const header = (
    <PageHeader
      title={copy.title}
      description={copy.description}
      actions={
        <>
          {forms && forms.length > 0 && <SearchInput value={query} onChange={setQuery} placeholder="Search forms" />}
          {mode === 'manage' && (
            <Link href="/form_builder" className={button.primary}>
              <FiPlus size={16} /> New form
            </Link>
          )}
        </>
      }
    />
  );

  if (error && !forms) return (<>{header}<ErrorState message={error} onRetry={load} /></>);
  if (!forms) return (<>{header}<Spinner label="Loading forms…" /></>);

  return (
    <>
      {header}
      {notice && (
        <div className="mb-4">
          <Alert tone="success">{notice}</Alert>
        </div>
      )}
      {error && (
        <div className="mb-4">
          <Alert tone="error">{error}</Alert>
        </div>
      )}

      {forms.length === 0 ? (
        <EmptyState
          icon={FiFileText}
          title="No forms yet"
          description={mode === 'manage' ? 'Build your first form with the drag-and-drop editor.' : 'Forms created by an administrator will appear here.'}
          action={
            mode === 'manage' && (
              <Link href="/form_builder" className={button.primary}>
                <FiPlus size={16} /> Create a form
              </Link>
            )
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState icon={FiFileText} title="No matching forms" description={`Nothing matches “${query}”.`} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((form) => (
            <li key={form.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300 hover:shadow-md">
              <div className="mb-3 flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <FiFileText size={18} />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-slate-900" title={form.title}>
                    {form.title}
                  </h2>
                  <p className="line-clamp-2 text-sm text-slate-500">{form.description || 'No description'}</p>
                </div>
              </div>

              <dl className="mb-4 mt-auto flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                <div className="flex items-center gap-1">
                  <FiInbox aria-hidden />
                  <dt className="sr-only">Responses</dt>
                  <dd>
                    {form.responseCount} response{Number(form.responseCount) === 1 ? '' : 's'}
                  </dd>
                </div>
                <div className="flex items-center gap-1">
                  <FiClock aria-hidden />
                  <dt className="sr-only">Last response</dt>
                  <dd>{form.lastResponse ? `Last ${formatDate(form.lastResponse)}` : 'No responses yet'}</dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                {mode === 'manage' && (
                  <>
                    <Link href={`/dashboard/super-admin/forms/edit/${form.id}`} className={`${button.primary} px-3 py-1.5`}>
                      <FiEdit2 size={14} /> Edit
                    </Link>
                    <Link href={`/dashboard/super-admin/forms/view/${form.id}`} className={`${button.secondary} px-3 py-1.5`}>
                      <FiEye size={14} /> Preview
                    </Link>
                  </>
                )}
                {mode === 'fill' && (
                  <Link href={`/dashboard/commercial/forms/fill/${form.id}`} className={`${button.primary} px-3 py-1.5`}>
                    <FiEdit3 size={14} /> Fill for a client
                  </Link>
                )}
                <Link
                  href={`/dashboard/commercial/forms/responses/${form.id}`}
                  className={`${mode === 'review' ? button.primary : button.secondary} px-3 py-1.5`}
                >
                  <FiInbox size={14} /> {mode === 'review' ? 'Review responses' : 'Responses'}
                </Link>
                {mode === 'manage' && (
                  <button
                    type="button"
                    onClick={() => setToDelete(form)}
                    aria-label={`Delete ${form.title}`}
                    title="Delete"
                    className="ml-auto rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                  >
                    <FiTrash2 size={16} />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {toDelete && (
        <Modal
          title="Delete form?"
          onClose={() => setToDelete(null)}
          footer={
            <>
              <button type="button" className={button.secondary} onClick={() => setToDelete(null)}>
                Cancel
              </button>
              <button type="button" className={button.danger} onClick={confirmDelete} disabled={deleting}>
                {deleting ? 'Deleting…' : 'Delete form'}
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            “<strong className="text-slate-900">{toDelete.title}</strong>” will be permanently deleted.
            {Number(toDelete.responseCount) > 0 && (
              <> Its <strong className="text-slate-900">{toDelete.responseCount} submitted response(s)</strong> will be deleted too.</>
            )}
          </p>
        </Modal>
      )}
    </>
  );
}
