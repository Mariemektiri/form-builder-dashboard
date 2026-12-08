'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { FiArrowLeft, FiCheck } from 'react-icons/fi';
import { Alert, Card, Field, PageHeader, button, inputCls } from '@/components/ui';
import { apiFetch } from '@/lib/api';

type Key =
  | 'companyName'
  | 'legalForm'
  | 'registrationNumber'
  | 'vatNumber'
  | 'industry'
  | 'foundingDate'
  | 'address'
  | 'city'
  | 'postalCode'
  | 'country'
  | 'phone'
  | 'email'
  | 'website'
  | 'description'
  | 'employees'
  | 'revenue'
  | 'ceoName'
  | 'contactPerson';

interface FieldDef {
  key: Key;
  label: string;
  type?: 'text' | 'email' | 'tel' | 'url' | 'date' | 'select' | 'textarea';
  required?: boolean;
  placeholder?: string;
  wide?: boolean;
}

const LEGAL_FORMS = ['SARL', 'SA', 'SAS', 'EI', 'Other'];

const GROUPS: { title: string; description: string; fields: FieldDef[] }[] = [
  {
    title: 'Company',
    description: 'Legal identity of the company.',
    fields: [
      { key: 'companyName', label: 'Company name', required: true, wide: true },
      { key: 'legalForm', label: 'Legal form', type: 'select', required: true },
      { key: 'registrationNumber', label: 'Registration number', required: true },
      { key: 'vatNumber', label: 'VAT number' },
      { key: 'industry', label: 'Industry', required: true },
      { key: 'foundingDate', label: 'Founding date', type: 'date' },
    ],
  },
  {
    title: 'Contact',
    description: 'How to reach the company.',
    fields: [
      { key: 'email', label: 'Email', type: 'email', required: true },
      { key: 'phone', label: 'Phone', type: 'tel', required: true },
      { key: 'website', label: 'Website', type: 'url', placeholder: 'https://', wide: true },
      { key: 'address', label: 'Address', required: true, wide: true },
      { key: 'city', label: 'City', required: true },
      { key: 'postalCode', label: 'Postal code', required: true },
      { key: 'country', label: 'Country', required: true },
    ],
  },
  {
    title: 'Business & management',
    description: 'Optional details used in reports.',
    fields: [
      { key: 'employees', label: 'Number of employees' },
      { key: 'revenue', label: 'Annual revenue' },
      { key: 'ceoName', label: 'CEO / director' },
      { key: 'contactPerson', label: 'Contact person' },
      { key: 'description', label: 'Description', type: 'textarea', wide: true },
    ],
  },
];

const EMPTY = Object.fromEntries(GROUPS.flatMap((g) => g.fields.map((f) => [f.key, '']))) as Record<Key, string>;

export default function ClientForm({ doneHref }: Readonly<{ doneHref: string }>) {
  const router = useRouter();
  const [values, setValues] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const onChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await apiFetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || 'The client could not be saved.');
      router.push(doneHref);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The client could not be saved.');
      setSaving(false);
    }
  };

  const renderInput = (f: FieldDef) => {
    const common = { id: f.key, name: f.key, value: values[f.key], onChange, required: f.required, className: inputCls };
    if (f.type === 'select') {
      return (
        <select {...common}>
          <option value="">Select…</option>
          {LEGAL_FORMS.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
    }
    if (f.type === 'textarea') return <textarea {...common} rows={4} />;
    return <input {...common} type={f.type ?? 'text'} placeholder={f.placeholder} />;
  };

  return (
    <div className="mx-auto max-w-4xl">
      <Link href={doneHref} className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900">
        <FiArrowLeft /> Back to clients
      </Link>
      <PageHeader title="New client" description="Fields marked * are required." />

      <form onSubmit={submit} className="space-y-6">
        {error && <Alert tone="error">{error}</Alert>}
        {GROUPS.map((group) => (
          <Card key={group.title} className="p-6">
            <div className="grid gap-6 lg:grid-cols-3">
              <div>
                <h2 className="font-semibold text-slate-900">{group.title}</h2>
                <p className="mt-1 text-sm text-slate-500">{group.description}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
                {group.fields.map((f) => (
                  <div key={f.key} className={f.wide ? 'sm:col-span-2' : ''}>
                    <Field label={f.label} htmlFor={f.key} required={f.required}>
                      {renderInput(f)}
                    </Field>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        ))}

        <div className="flex justify-end gap-2">
          <Link href={doneHref} className={button.secondary}>
            Cancel
          </Link>
          <button type="submit" className={button.primary} disabled={saving}>
            <FiCheck size={16} /> {saving ? 'Saving…' : 'Save client'}
          </button>
        </div>
      </form>
    </div>
  );
}
