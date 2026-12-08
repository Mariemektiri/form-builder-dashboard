'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiArrowLeft, FiInbox } from 'react-icons/fi';
import { EmptyState, ErrorState, PageHeader, SearchInput, Spinner, button } from '@/components/ui';
import { ResponseCard, type FormattedResponse } from '@/components/responses/ResponseCard';
import { StatusTabs, countByStatus, matchesStatus, type StatusFilter } from '@/components/responses/StatusTabs';
import { apiFetch } from '@/lib/api';
import { readSession } from '@/lib/session';

export default function FormResponsesPage() {
  const params = useParams();
  const formId = Array.isArray(params.formId) ? params.formId[0] : params.formId;

  const [title, setTitle] = useState('');
  const [responses, setResponses] = useState<FormattedResponse[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [canReview, setCanReview] = useState(false);

  useEffect(() => {
    const role = readSession()?.role;
    setCanReview(role === 'assistance' || role === 'superadmin');
  }, []);

  const load = useCallback(async () => {
    if (!formId) return;
    setError('');
    try {
      const [formRes, respRes] = await Promise.all([
        apiFetch(`/api/forms/${formId}`),
        apiFetch(`/api/form-responses/form/${formId}`),
      ]);
      if (formRes.status === 404) throw new Error('This form no longer exists.');
      if (!formRes.ok || !respRes.ok) throw new Error('Unable to load responses.');
      setTitle((await formRes.json()).title ?? '');
      setResponses(await respRes.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load responses.');
    }
  }, [formId]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (id: number, status: string) => {
    const res = await apiFetch(`/api/form-responses/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error((await res.json().catch(() => null))?.message ?? 'Unable to update status.');
    setResponses((prev) => prev?.map((r) => (r.id === id ? { ...r, status } : r)) ?? null);
  };

  const counts = useMemo(() => countByStatus(responses ?? []), [responses]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (responses ?? []).filter(
      (r) => matchesStatus(filter, r.status) && (!q || (r.clientName ?? '').toLowerCase().includes(q))
    );
  }, [responses, query, filter]);

  const header = (
    <PageHeader
      title={title ? `${title} — responses` : 'Form responses'}
      description="Expand a submission to read its answers, export it as PDF or review it."
      actions={
        <>
          {responses && responses.length > 0 && <SearchInput value={query} onChange={setQuery} placeholder="Search client" />}
          <Link href="/dashboard/commercial/forms/responses" className={button.secondary}>
            <FiArrowLeft size={14} /> All responses
          </Link>
        </>
      }
    />
  );

  if (error) return (<>{header}<ErrorState message={error} onRetry={load} /></>);
  if (!responses) return (<>{header}<Spinner label="Loading responses…" /></>);
  if (responses.length === 0)
    return (<>{header}<EmptyState icon={FiInbox} title="No responses yet" description="Submissions for this form will appear here." /></>);

  return (
    <>
      {header}
      <StatusTabs value={filter} onChange={setFilter} counts={counts} />
      {visible.length === 0 ? (
        <EmptyState icon={FiInbox} title="No matching responses" description="Try another status or search." />
      ) : (
        <div className="space-y-3">
          {visible.map((r) => (
            <ResponseCard
              key={r.id}
              response={r}
              heading={r.clientName ?? 'Unknown client'}
              canReview={canReview}
              onStatusChange={updateStatus}
              defaultOpen={visible.length === 1}
            />
          ))}
        </div>
      )}
    </>
  );
}
