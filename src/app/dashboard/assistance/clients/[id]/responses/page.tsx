'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiArrowLeft, FiInbox, FiMail, FiPhone, FiUser } from 'react-icons/fi';
import { EmptyState, ErrorState, PageHeader, SearchInput, Spinner, button } from '@/components/ui';
import { ResponseCard, type FormattedResponse } from '@/components/responses/ResponseCard';
import { StatusTabs, countByStatus, matchesStatus, type StatusFilter } from '@/components/responses/StatusTabs';
import { apiFetch } from '@/lib/api';
import { readSession } from '@/lib/session';

interface ClientInfo {
  id: number;
  companyName: string;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string | null;
}

export default function ClientResponsesPage() {
  const params = useParams();
  const clientId = Array.isArray(params.id) ? params.id[0] : params.id;

  const [client, setClient] = useState<ClientInfo | null>(null);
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
    if (!clientId) return;
    setError('');
    try {
      const res = await apiFetch(`/api/clients/${clientId}/responses`);
      if (res.status === 404) throw new Error('This client no longer exists.');
      if (!res.ok) throw new Error('Unable to load responses.');
      const data: { client: ClientInfo; responses: FormattedResponse[] } = await res.json();
      setClient(data.client);
      setResponses(data.responses);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load responses.');
    }
  }, [clientId]);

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
      (r) => matchesStatus(filter, r.status) && (!q || r.formTitle.toLowerCase().includes(q))
    );
  }, [responses, query, filter]);

  const contact = client && (
    <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
      {client.contactPerson && <span className="inline-flex items-center gap-1"><FiUser size={13} /> {client.contactPerson}</span>}
      {client.email && <span className="inline-flex items-center gap-1"><FiMail size={13} /> {client.email}</span>}
      {client.phone && <span className="inline-flex items-center gap-1"><FiPhone size={13} /> {client.phone}</span>}
    </span>
  );

  const header = (
    <PageHeader
      title={client?.companyName ?? 'Client responses'}
      description={contact || 'All submissions for this client.'}
      actions={
        <>
          {responses && responses.length > 0 && <SearchInput value={query} onChange={setQuery} placeholder="Search form" />}
          <Link href="/dashboard/assistance/clients" className={button.secondary}>
            <FiArrowLeft size={14} /> Clients
          </Link>
        </>
      }
    />
  );

  if (error) return (<>{header}<ErrorState message={error} onRetry={load} /></>);
  if (!responses) return (<>{header}<Spinner label="Loading responses…" /></>);
  if (responses.length === 0)
    return (<>{header}<EmptyState icon={FiInbox} title="No submissions yet" description="Forms filled for this client will appear here." /></>);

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
              heading={r.formTitle}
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
