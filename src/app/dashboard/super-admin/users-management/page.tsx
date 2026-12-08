'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiEdit2, FiEye, FiEyeOff, FiLock, FiPlus, FiTrash2, FiUsers } from 'react-icons/fi';
import { Alert, Card, EmptyState, ErrorState, Field, Modal, PageHeader, SearchInput, Spinner, button, inputCls } from '@/components/ui';
import { ROLE_LABEL, type Role } from '@/config/navigation';
import { apiFetch } from '@/lib/api';

interface User {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  isProtected: boolean;
}

interface Draft {
  id?: number;
  fullName: string;
  email: string;
  password: string;
  role: Role;
  isProtected?: boolean;
}

const ROLE_STYLE: Record<Role, string> = {
  superadmin: 'bg-violet-50 text-violet-700 ring-violet-200',
  commercial: 'bg-blue-50 text-blue-700 ring-blue-200',
  assistance: 'bg-teal-50 text-teal-700 ring-teal-200',
};

const EMPTY: Draft = { fullName: '', email: '', password: '', role: 'commercial' };

export default function UsersPage() {
  const [users, setUsers] = useState<User[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [toDelete, setToDelete] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState('');
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const res = await apiFetch('/api/users');
      if (!res.ok) throw new Error();
      setUsers(await res.json());
    } catch {
      setLoadError('Unable to load users.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (users ?? []).filter((u) => !q || u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  }, [users, query]);

  const open = (d: Draft) => {
    setModalError('');
    setShowPassword(false);
    setDraft(d);
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    setModalError('');
    const editing = draft.id !== undefined;
    try {
      const res = await apiFetch(editing ? `/api/users/${draft.id}` : '/api/users', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: draft.fullName, email: draft.email, password: draft.password, role: draft.role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Save failed');
      setDraft(null);
      setMessage({ tone: 'success', text: editing ? `${draft.fullName} was updated.` : `${draft.fullName} was added.` });
      load();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    setBusy(true);
    try {
      const res = await apiFetch(`/api/users/${toDelete.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Delete failed');
      setUsers((list) => list?.filter((u) => u.id !== toDelete.id) ?? null);
      setMessage({ tone: 'success', text: `${toDelete.fullName} was removed.` });
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Delete failed' });
    } finally {
      setBusy(false);
      setToDelete(null);
    }
  };

  const header = (
    <PageHeader
      title="Users"
      description="People who can sign in, and what they can access."
      actions={
        <>
          {users && users.length > 0 && <SearchInput value={query} onChange={setQuery} placeholder="Search users" />}
          <button type="button" className={button.primary} onClick={() => open(EMPTY)}>
            <FiPlus size={16} /> Add user
          </button>
        </>
      }
    />
  );

  if (loadError) return (<>{header}<ErrorState message={loadError} onRetry={load} /></>);
  if (!users) return (<>{header}<Spinner label="Loading users…" /></>);

  const editing = draft?.id !== undefined;

  return (
    <>
      {header}
      {message && (
        <div className="mb-4">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}

      {visible.length === 0 ? (
        <EmptyState icon={FiUsers} title={query ? 'No matching users' : 'No users yet'} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3">Name</th>
                  <th scope="col" className="px-5 py-3">Email</th>
                  <th scope="col" className="px-5 py-3">Role</th>
                  <th scope="col" className="px-5 py-3 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                          {u.fullName
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((p) => p[0]?.toUpperCase())
                            .join('')}
                        </span>
                        <span className="font-medium text-slate-900">{u.fullName}</span>
                        {u.isProtected && (
                          <span title="Main account: cannot be deleted" className="text-slate-400">
                            <FiLock size={13} aria-label="Protected account" />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{u.email}</td>
                    <td className="px-5 py-3.5">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${ROLE_STYLE[u.role] ?? ''}`}>
                        {ROLE_LABEL[u.role] ?? u.role}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          className={button.icon}
                          aria-label={`Edit ${u.fullName}`}
                          title="Edit"
                          onClick={() => open({ id: u.id, fullName: u.fullName, email: u.email, password: '', role: u.role, isProtected: u.isProtected })}
                        >
                          <FiEdit2 size={16} />
                        </button>
                        {!u.isProtected && (
                          <button
                            type="button"
                            className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                            aria-label={`Delete ${u.fullName}`}
                            title="Delete"
                            onClick={() => setToDelete(u)}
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

      {draft && (
        <Modal
          title={editing ? `Edit ${draft.fullName || 'user'}` : 'Add user'}
          onClose={() => setDraft(null)}
          footer={
            <>
              <button type="button" className={button.secondary} onClick={() => setDraft(null)}>
                Cancel
              </button>
              <button type="button" className={button.primary} onClick={save} disabled={busy}>
                {busy ? 'Saving…' : editing ? 'Save changes' : 'Add user'}
              </button>
            </>
          }
        >
          <div className="space-y-4">
            {modalError && <Alert tone="error">{modalError}</Alert>}
            <Field label="Full name" htmlFor="user-name" required>
              <input
                id="user-name"
                className={inputCls}
                value={draft.fullName}
                disabled={draft.isProtected}
                onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
              />
            </Field>
            <Field label="Email" htmlFor="user-email" required hint="Used to sign in and to receive the login code.">
              <input id="user-email" type="email" className={inputCls} value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
            </Field>
            <Field
              label={editing ? 'New password' : 'Password'}
              htmlFor="user-password"
              required={!editing}
              hint={editing ? 'Leave empty to keep the current password. At least 8 characters.' : 'At least 8 characters.'}
            >
              <div className="relative">
                <input
                  id="user-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  className={`${inputCls} pr-10`}
                  value={draft.password}
                  onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                </button>
              </div>
            </Field>
            <Field label="Role" htmlFor="user-role">
              <select
                id="user-role"
                className={inputCls}
                value={draft.role}
                disabled={draft.isProtected}
                onChange={(e) => setDraft({ ...draft, role: e.target.value as Role })}
              >
                {(Object.keys(ROLE_LABEL) as Role[])
                  .filter((r) => r !== 'superadmin' || editing)
                  .map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
              </select>
            </Field>
          </div>
        </Modal>
      )}

      {toDelete && (
        <Modal
          title="Remove user?"
          onClose={() => setToDelete(null)}
          footer={
            <>
              <button type="button" className={button.secondary} onClick={() => setToDelete(null)}>
                Cancel
              </button>
              <button type="button" className={button.danger} onClick={remove} disabled={busy}>
                {busy ? 'Removing…' : 'Remove user'}
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            <strong className="text-slate-900">{toDelete.fullName}</strong> will no longer be able to sign in.
          </p>
        </Modal>
      )}
    </>
  );
}
