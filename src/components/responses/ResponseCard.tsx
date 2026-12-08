'use client';

import { useState } from 'react';
import { FiChevronDown, FiDownload } from 'react-icons/fi';
import { Card, StatusBadge, button, inputCls } from '@/components/ui';
import { downloadFile } from '@/lib/api';

// Forme renvoyée par l'API (réponses déjà mises en forme côté serveur, comme dans le PDF).
export interface AnswerRow {
  label: string;
  value: string;
  details: { label: string; value: string }[];
}
export interface AnswerBlock {
  title: string;
  rows: AnswerRow[];
}
export interface FormattedResponse {
  id: number;
  formId: number;
  formTitle: string;
  clientId?: number | null;
  clientName?: string | null;
  status: string | null;
  submittedAt: string;
  blocks: AnswerBlock[];
}

export const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending review' },
  { value: 'approved', label: 'Approve' },
  { value: 'needs_correction', label: 'Request corrections' },
  { value: 'rejected', label: 'Reject' },
] as const;

const formatDateTime = (v: string) =>
  new Date(v).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function ResponseCard({
  response,
  heading,
  canReview = false,
  onStatusChange,
  defaultOpen = false,
}: Readonly<{
  response: FormattedResponse;
  heading: string;
  canReview?: boolean;
  onStatusChange?: (id: number, status: string) => Promise<void>;
  defaultOpen?: boolean;
}>) {
  const [open, setOpen] = useState(defaultOpen);
  const [busy, setBusy] = useState<'pdf' | 'status' | null>(null);
  const [error, setError] = useState('');
  const answered = response.blocks.reduce((n, b) => n + b.rows.filter((r) => r.value).length, 0);
  const total = response.blocks.reduce((n, b) => n + b.rows.length, 0);
  const locked = response.status === 'approved';

  const exportPdf = async () => {
    setBusy('pdf');
    setError('');
    try {
      await downloadFile(`/api/reports/generate/${response.id}`, `response_${response.id}.pdf`);
    } catch {
      setError('PDF export failed.');
    } finally {
      setBusy(null);
    }
  };

  const changeStatus = async (status: string) => {
    if (!onStatusChange) return;
    setBusy('status');
    setError('');
    try {
      await onStatusChange(response.id, status);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update status.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="group flex min-w-0 flex-1 items-start gap-3 text-left"
        >
          <FiChevronDown
            className={`mt-1 shrink-0 text-slate-400 transition group-hover:text-slate-700 ${open ? '' : '-rotate-90'}`}
            aria-hidden
          />
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="truncate font-semibold text-slate-900">{heading}</span>
              <StatusBadge status={response.status} />
            </span>
            <span className="mt-0.5 block text-xs text-slate-500">
              #{String(response.id).padStart(6, '0')} · {formatDateTime(response.submittedAt)} · {answered}/{total} answered
            </span>
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-2">
          {canReview && !locked && (
            <select
              aria-label="Change status"
              value={response.status ?? 'pending'}
              disabled={busy === 'status'}
              onChange={(e) => changeStatus(e.target.value)}
              className={`${inputCls} w-auto py-1.5`}
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          )}
          <button type="button" onClick={exportPdf} disabled={busy === 'pdf'} className={`${button.secondary} py-1.5`}>
            <FiDownload size={14} /> {busy === 'pdf' ? 'Exporting…' : 'PDF'}
          </button>
        </div>
      </div>

      {error && <p className="border-t border-red-100 bg-red-50 px-5 py-2 text-sm text-red-700">{error}</p>}

      {open && (
        <div className="space-y-6 border-t border-slate-100 bg-slate-50/50 px-5 py-5">
          {response.blocks.length === 0 && <p className="text-sm text-slate-500">This form has no fields.</p>}
          {response.blocks.map((block, bi) => (
            <section key={bi}>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <span className="h-4 w-1 rounded-full bg-indigo-500" aria-hidden />
                {block.title || `Section ${bi + 1}`}
              </h3>
              <dl className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white">
                {block.rows.map((row, ri) => (
                  <div key={ri} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-4">
                    <dt className="text-sm font-medium text-slate-600">{row.label}</dt>
                    <dd className="text-sm">
                      {row.value ? (
                        <span className="whitespace-pre-wrap break-words text-slate-900">{row.value}</span>
                      ) : (
                        <span className="italic text-slate-400">Not answered</span>
                      )}
                      {row.details.length > 0 && (
                        <ul className="mt-1.5 space-y-1 border-l-2 border-indigo-200 pl-3">
                          {row.details.map((d, di) => (
                            <li key={di} className="text-xs text-slate-600">
                              <span className="font-medium text-slate-500">{d.label} :</span>{' '}
                              <span className="text-slate-800">{d.value}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
    </Card>
  );
}
