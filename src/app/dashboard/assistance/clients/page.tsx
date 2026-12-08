'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiChevronRight, FiMail, FiPhone, FiPlus, FiUsers } from 'react-icons/fi';
import { Card, EmptyState, ErrorState, PageHeader, SearchInput, Spinner, button, formatDate } from '@/components/ui';
import { apiFetch } from '@/lib/api';

interface ClientSummary {
  client: { id: number; companyName: string; contactPerson?: string | null; email?: string | null; phone?: string | null };
  lastSubmission: string | null;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  needsCorrectionCount: number;
}

// Ordre et couleurs de la barre de répartition (mêmes teintes que les badges de statut).
const SEGMENTS = [
  { key: 'approvedCount', label: 'Approved', bar: 'bg-emerald-500' },
  { key: 'pendingCount', label: 'Pending', bar: 'bg-amber-400' },
  { key: 'needsCorrectionCount', label: 'Needs correction', bar: 'bg-orange-500' },
  { key: 'rejectedCount', label: 'Rejected', bar: 'bg-red-500' },
] as const;

const total = (s: ClientSummary) => SEGMENTS.reduce((n, seg) => n + (Number(s[seg.key]) || 0), 0);

function StatusBar({ summary }: Readonly<{ summary: ClientSummary }>) {
  const sum = total(summary);
  if (!sum) return <span className="text-xs text-slate-400">No submissions</span>;
  const parts = SEGMENTS.filter((seg) => summary[seg.key] > 0);
  return (
    <div className="w-44">
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-slate-100">
        {parts.map((seg) => (
          <div
            key={seg.key}
            className={seg.bar}
            style={{ width: `${(summary[seg.key] / sum) * 100}%` }}
            title={`${seg.label}: ${summary[seg.key]}`}
          />
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {parts.map((seg) => `${summary[seg.key]} ${seg.label.toLowerCase()}`).join(' · ')}
      </p>
    </div>
  );
}

export default function ClientDirectoryPage() {
  const [clients, setClients] = useState<ClientSummary[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await apiFetch('/api/clients/summary');
      if (!res.ok) throw new Error();
      setClients(await res.json());
    } catch {
      setError('Unable to load clients.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (clients ?? []).filter(({ client }) =>
      !q || [client.companyName, client.contactPerson, client.email].some((v) => v?.toLowerCase().includes(q))
    );
  }, [clients, query]);

  const header = (
    <PageHeader
      title="Clients"
      description="Submission activity per client. Open a client to review their responses."
      actions={
        <>
          {clients && clients.length > 0 && <SearchInput value={query} onChange={setQuery} placeholder="Search clients" />}
          <Link href="/dashboard/assistance/clients/new" className={button.primary}>
            <FiPlus size={16} /> New client
          </Link>
        </>
      }
    />
  );

  if (error) return (<>{header}<ErrorState message={error} onRetry={load} /></>);
  if (!clients) return (<>{header}<Spinner label="Loading clients…" /></>);
  if (clients.length === 0)
    return (<>{header}<EmptyState icon={FiUsers} title="No clients yet" description="Clients you add will appear here." /></>);

  return (
    <>
      {header}
      {visible.length === 0 ? (
        <EmptyState icon={FiUsers} title="No matching clients" description="Try another search." />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3">Company</th>
                  <th scope="col" className="px-5 py-3">Contact</th>
                  <th scope="col" className="px-5 py-3">Last submission</th>
                  <th scope="col" className="px-5 py-3">Submissions</th>
                  <th scope="col" className="px-5 py-3"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((s) => {
                  const { client } = s;
                  const href = `/dashboard/assistance/clients/${client.id}/responses`;
                  return (
                    <tr key={client.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <Link href={href} className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 font-semibold text-blue-700">
                            {client.companyName?.charAt(0).toUpperCase() || '?'}
                          </span>
                          <span className="font-medium text-slate-900 hover:text-blue-700">{client.companyName}</span>
                        </Link>
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        <div>{client.contactPerson || '—'}</div>
                        <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-500">
                          {client.email && <span className="inline-flex items-center gap-1"><FiMail size={11} /> {client.email}</span>}
                          {client.phone && <span className="inline-flex items-center gap-1"><FiPhone size={11} /> {client.phone}</span>}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-slate-600">{formatDate(s.lastSubmission)}</td>
                      <td className="px-5 py-3"><StatusBar summary={s} /></td>
                      <td className="px-5 py-3 text-right">
                        <Link href={href} className={button.ghost}>
                          Responses <FiChevronRight size={14} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
