'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiDownload, FiExternalLink, FiInbox } from 'react-icons/fi';
import { Alert, Card, EmptyState, ErrorState, PageHeader, SearchInput, Spinner, StatusBadge, button } from '@/components/ui';
import { StatusTabs, countByStatus, matchesStatus, type StatusFilter } from '@/components/responses/StatusTabs';
import { apiFetch, downloadFile } from '@/lib/api';

interface ResponseRow {
  id: number;
  formId: number;
  formTitle: string;
  clientName: string | null;
  submittedAt: string;
  status: string | null;
}

export default function ResponsesPage() {
  const [rows, setRows] = useState<ResponseRow[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [pdfError, setPdfError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await apiFetch('/api/form-responses');
      if (!res.ok) throw new Error();
      setRows(await res.json());
    } catch {
      setError('Unable to load responses.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => countByStatus(rows ?? []), [rows]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (rows ?? []).filter(
      (r) =>
        matchesStatus(filter, r.status) &&
        (!q || r.formTitle.toLowerCase().includes(q) || (r.clientName ?? '').toLowerCase().includes(q))
    );
  }, [rows, query, filter]);

  const header = (
    <PageHeader
      title="Responses"
      description="Every submission across all forms, newest first."
      actions={rows && rows.length > 0 && <SearchInput value={query} onChange={setQuery} placeholder="Search form or client" />}
    />
  );

  if (error) return (<>{header}<ErrorState message={error} onRetry={load} /></>);
  if (!rows) return (<>{header}<Spinner label="Loading responses…" /></>);
  if (rows.length === 0)
    return (<>{header}<EmptyState icon={FiInbox} title="No responses yet" description="Submitted forms will appear here." /></>);

  return (
    <>
      {header}
      <StatusTabs value={filter} onChange={setFilter} counts={counts} />
      {pdfError && (
        <div className="mb-4">
          <Alert tone="error">{pdfError}</Alert>
        </div>
      )}

      {visible.length === 0 ? (
        <EmptyState icon={FiInbox} title="No matching responses" description="Try another status or search." />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3">Form</th>
                  <th scope="col" className="px-5 py-3">Client</th>
                  <th scope="col" className="px-5 py-3">Submitted</th>
                  <th scope="col" className="px-5 py-3">Status</th>
                  <th scope="col" className="px-5 py-3 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5 font-medium text-slate-900">{r.formTitle}</td>
                    <td className="px-5 py-3.5 text-slate-600">{r.clientName || 'Unknown client'}</td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">{new Date(r.submittedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1">
                        <Link href={`/dashboard/commercial/forms/responses/${r.formId}`} className={button.ghost}>
                          <FiExternalLink size={14} /> Open
                        </Link>
                        <button
                          type="button"
                          className={button.ghost}
                          onClick={() => {
                            setPdfError('');
                            downloadFile(`/api/reports/generate/${r.id}`, `response_${r.id}.pdf`).catch(() =>
                              setPdfError('The PDF could not be generated.')
                            );
                          }}
                        >
                          <FiDownload size={14} /> PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
