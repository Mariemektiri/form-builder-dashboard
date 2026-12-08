'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiBriefcase, FiCheck, FiEdit2, FiPlus, FiTrash2 } from 'react-icons/fi';
import { Alert, Card, EmptyState, ErrorState, Field, Modal, PageHeader, SearchInput, Spinner, button, inputCls } from '@/components/ui';
import { apiFetch } from '@/lib/api';

interface Client {
  id: number;
  companyName: string;
  email: string | null;
  phone: string | null;
  industry: string | null;
  city: string | null;
  contactPerson?: string | null;
}

type Editable = Pick<Client, 'companyName' | 'email' | 'phone' | 'industry' | 'city'>;
const EDIT_FIELDS: { key: keyof Editable; label: string; type?: string }[] = [
  { key: 'companyName', label: 'Company name' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'industry', label: 'Industry' },
  { key: 'city', label: 'City' },
];

export default function ClientsTable({ newClientHref, canDelete }: Readonly<{ newClientHref: string; canDelete: boolean }>) {
  const [clients, setClients] = useState<Client[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Client | null>(null);
  const [draft, setDraft] = useState<Editable>({ companyName: '', email: '', phone: '', industry: '', city: '' });
  const [toDelete, setToDelete] = useState<Client | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [modalError, setModalError] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const res = await apiFetch('/api/clients');
      if (!res.ok) throw new Error();
      setClients(await res.json());
    } catch {
      setLoadError('Unable to load clients.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!clients || !q) return clients ?? [];
    return clients.filter((c) =>
      [c.companyName, c.email, c.industry, c.city, c.contactPerson].some((v) => (v ?? '').toLowerCase().includes(q))
    );
  }, [clients, query]);

  const openEdit = (c: Client) => {
    setModalError('');
    setEditing(c);
    setDraft({ companyName: c.companyName ?? '', email: c.email ?? '', phone: c.phone ?? '', industry: c.industry ?? '', city: c.city ?? '' });
  };

  const save = async () => {
    if (!editing) return;
    if (!draft.companyName?.trim()) {
      setModalError('Company name is required.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch(`/api/clients/${editing.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || 'Update failed');
      setClients((list) => list?.map((c) => (c.id === editing.id ? { ...c, ...draft } : c)) ?? null);
      setMessage({ tone: 'success', text: `${draft.companyName} was updated.` });
      setEditing(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    setBusy(true);
    try {
      const res = await apiFetch(`/api/clients/${toDelete.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Delete failed');
      setClients((list) => list?.filter((c) => c.id !== toDelete.id) ?? null);
      setMessage({ tone: 'success', text: `${toDelete.companyName} was deleted.` });
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Delete failed' });
    } finally {
      setBusy(false);
      setToDelete(null);
    }
  };

  const header = (
    <PageHeader
      title="Clients"
      description={clients ? `${clients.length} client${clients.length === 1 ? '' : 's'}` : undefined}
      actions={
        <>
          {clients && clients.length > 0 && <SearchInput value={query} onChange={setQuery} placeholder="Search clients" />}
          <Link href={newClientHref} className={button.primary}>
            <FiPlus size={16} /> New client
          </Link>
        </>
      }
    />
  );

  if (loadError) return (<>{header}<ErrorState message={loadError} onRetry={load} /></>);
  if (!clients) return (<>{header}<Spinner label="Loading clients…" /></>);

  return (
    <>
      {header}
      {message && (
        <div className="mb-4">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}

      {clients.length === 0 ? (
        <EmptyState
          icon={FiBriefcase}
          title="No clients yet"
          description="Add your first client to start filling forms for them."
          action={
            <Link href={newClientHref} className={button.primary}>
              <FiPlus size={16} /> New client
            </Link>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState icon={FiBriefcase} title="No matching clients" description={`Nothing matches “${query}”.`} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3">Company</th>
                  <th scope="col" className="px-5 py-3">Contact</th>
                  <th scope="col" className="px-5 py-3">Industry</th>
                  <th scope="col" className="px-5 py-3">City</th>
                  <th scope="col" className="px-5 py-3 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((c) => (
                  <tr key={c.id} className="transition hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-600">
                          {c.companyName?.slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <p className="font-medium text-slate-900">{c.companyName}</p>
                          {c.contactPerson && <p className="text-xs text-slate-500">{c.contactPerson}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-slate-700">{c.email || '—'}</p>
                      <p className="text-xs text-slate-500">{c.phone}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      {c.industry ? (
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">{c.industry}</span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{c.city || '—'}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1">
                        <button type="button" onClick={() => openEdit(c)} className={button.icon} aria-label={`Edit ${c.companyName}`} title="Edit">
                          <FiEdit2 size={16} />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setToDelete(c)}
                            className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                            aria-label={`Delete ${c.companyName}`}
                            title="Delete"
                          >
                            <FiTrash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {editing && (
        <Modal
          title={`Edit ${editing.companyName}`}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button type="button" className={button.secondary} onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="button" className={button.primary} onClick={save} disabled={busy}>
                <FiCheck size={16} /> {busy ? 'Saving…' : 'Save changes'}
              </button>
            </>
          }
        >
          <div className="space-y-4">
            {modalError && <Alert tone="error">{modalError}</Alert>}
            {EDIT_FIELDS.map(({ key, label, type }) => (
              <Field key={key} label={label} htmlFor={`edit-${key}`} required={key === 'companyName'}>
                <input
                  id={`edit-${key}`}
                  type={type ?? 'text'}
                  className={inputCls}
                  value={draft[key] ?? ''}
                  onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                />
              </Field>
            ))}
          </div>
        </Modal>
      )}

      {toDelete && (
        <Modal
          title="Delete client?"
          onClose={() => setToDelete(null)}
          footer={
            <>
              <button type="button" className={button.secondary} onClick={() => setToDelete(null)}>
                Cancel
              </button>
              <button type="button" className={button.danger} onClick={remove} disabled={busy}>
                {busy ? 'Deleting…' : 'Delete client'}
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            <strong className="text-slate-900">{toDelete.companyName}</strong> will be permanently deleted. Clients with submitted forms
            can&apos;t be deleted.
          </p>
        </Modal>
      )}
    </>
  );
}
