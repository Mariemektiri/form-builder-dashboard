'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FiArrowLeft, FiEdit3 } from 'react-icons/fi';
import FormRenderer from '@/components/form-builder/FormRenderer';
import type { ApiForm, BuilderForm } from '@/components/form-builder/types';
import { fromApi } from '@/components/form-builder/utils';
import { apiFetch } from '@/lib/api';

export default function ViewFormPage() {
  const params = useParams();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const [form, setForm] = useState<BuilderForm | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    apiFetch(`/api/forms/${id}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(res.status === 404 ? 'Form not found.' : 'Unable to load the form.');
        setForm(fromApi((await res.json()) as ApiForm));
      })
      .catch((err: Error) => setError(err.message));
  }, [id]);

  if (!id) return <p className="mt-10 text-center text-red-600">Missing form id in the URL.</p>;
  if (error) return <p className="mt-10 text-center text-red-600">{error}</p>;
  if (!form) return <p className="mt-10 text-center text-slate-500">Loading form…</p>;

  return (
    <div className="mx-auto max-w-3xl py-4">
      <div className="mb-4 flex items-center justify-between">
        <Link href="/dashboard/super-admin" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
          <FiArrowLeft /> Back to forms
        </Link>
        <Link
          href={`/dashboard/super-admin/forms/edit/${id}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <FiEdit3 /> Edit form
        </Link>
      </div>
      <FormRenderer form={form} note="Preview: answers you type here are not saved." />
    </div>
  );
}
