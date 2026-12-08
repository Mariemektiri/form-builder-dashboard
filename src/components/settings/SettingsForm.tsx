'use client';

import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { FiCheck, FiUpload } from 'react-icons/fi';
import { Alert, Card, ErrorState, Field, PageHeader, Spinner, button, inputCls } from '@/components/ui';
import { API_URL, apiFetch } from '@/lib/api';

type Key = 'siteName' | 'footerText' | 'contactEmail' | 'phone' | 'address' | 'facebook' | 'instagram' | 'twitter' | 'linkedin';
type Values = Record<Key, string> & { logoUrl: string };

const EMPTY: Values = {
  siteName: '',
  footerText: '',
  contactEmail: '',
  phone: '',
  address: '',
  facebook: '',
  instagram: '',
  twitter: '',
  linkedin: '',
  logoUrl: '',
};

const GROUPS: { title: string; description: string; fields: { key: Key; label: string; type?: string; placeholder?: string }[] }[] = [
  {
    title: 'Brand',
    description: 'Shown in the footer of every page.',
    fields: [
      { key: 'siteName', label: 'Site name' },
      { key: 'footerText', label: 'Footer text', placeholder: '© Tous droits réservés.' },
    ],
  },
  {
    title: 'Contact details',
    description: 'Displayed so people can reach you.',
    fields: [
      { key: 'contactEmail', label: 'Contact email', type: 'email' },
      { key: 'phone', label: 'Phone', type: 'tel' },
      { key: 'address', label: 'Address' },
    ],
  },
  {
    title: 'Social links',
    description: 'Full URLs, e.g. https://linkedin.com/company/…',
    fields: [
      { key: 'facebook', label: 'Facebook', type: 'url' },
      { key: 'instagram', label: 'Instagram', type: 'url' },
      { key: 'twitter', label: 'Twitter / X', type: 'url' },
      { key: 'linkedin', label: 'LinkedIn', type: 'url' },
    ],
  },
];

// L'API renvoie les réseaux sociaux dans `socialLinks` : on les remonte au premier niveau.
const normalize = (data: (Partial<Values> & { socialLinks?: Partial<Values> }) | null): Values => {
  const flat = { ...data?.socialLinks, ...data };
  return Object.fromEntries(Object.keys(EMPTY).map((k) => [k, flat[k as keyof Values] ?? ''])) as Values;
};

export default function SettingsForm() {
  const [values, setValues] = useState<Values | null>(null);
  const [loadError, setLoadError] = useState('');
  const [logo, setLogo] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    apiFetch('/api/settings')
      .then(async (res) => {
        if (!res.ok) throw new Error();
        setValues(normalize(await res.json()));
      })
      .catch(() => setLoadError('Unable to load settings.'));
  }, []);

  useEffect(() => {
    if (!logo) return setPreview(null);
    const url = URL.createObjectURL(logo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logo]);

  if (loadError) return <ErrorState message={loadError} onRetry={() => window.location.reload()} />;
  if (!values) return <Spinner label="Loading settings…" />;

  const onChange = (e: ChangeEvent<HTMLInputElement>) => setValues((v) => (v ? { ...v, [e.target.name]: e.target.value } : v));

  const onLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (file && file.size > 2 * 1024 * 1024) {
      setMessage({ tone: 'error', text: 'The logo must be 2 MB or smaller.' });
      return;
    }
    setMessage(null);
    setLogo(file);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const body = new FormData();
    for (const group of GROUPS) for (const f of group.fields) body.append(f.key, values[f.key]);
    if (logo) body.append('logo', logo);
    try {
      const res = await apiFetch('/api/settings', { method: 'POST', body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Settings could not be saved.');
      setValues(normalize(data));
      setLogo(null);
      setMessage({ tone: 'success', text: 'Settings saved.' });
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Settings could not be saved.' });
    } finally {
      setSaving(false);
    }
  };

  const logoSrc = preview ?? (values.logoUrl ? `${API_URL}${values.logoUrl}` : '/ezza.jpg');

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Settings" description="Branding and contact details shown across the app." />
      <form onSubmit={submit} className="space-y-6">
        {message && <Alert tone={message.tone}>{message.text}</Alert>}

        <Card className="p-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div>
              <h2 className="font-semibold text-slate-900">Logo</h2>
              <p className="mt-1 text-sm text-slate-500">PNG, JPEG, WebP or GIF, up to 2 MB.</p>
            </div>
            <div className="flex items-center gap-5 lg:col-span-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local ou logo servi par l'API */}
              <img src={logoSrc} alt="Current logo" className="h-16 w-16 rounded-lg border border-slate-200 object-contain p-1" />
              <label className={`${button.secondary} cursor-pointer`}>
                <FiUpload size={15} /> {logo ? 'Change file' : 'Upload new logo'}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={onLogo} />
              </label>
              {logo && <span className="truncate text-sm text-slate-500">{logo.name}</span>}
            </div>
          </div>
        </Card>

        {GROUPS.map((group) => (
          <Card key={group.title} className="p-6">
            <div className="grid gap-6 lg:grid-cols-3">
              <div>
                <h2 className="font-semibold text-slate-900">{group.title}</h2>
                <p className="mt-1 text-sm text-slate-500">{group.description}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
                {group.fields.map((f) => (
                  <Field key={f.key} label={f.label} htmlFor={`settings-${f.key}`}>
                    <input
                      id={`settings-${f.key}`}
                      name={f.key}
                      type={f.type ?? 'text'}
                      placeholder={f.placeholder}
                      value={values[f.key]}
                      onChange={onChange}
                      className={inputCls}
                    />
                  </Field>
                ))}
              </div>
            </div>
          </Card>
        ))}

        <div className="flex justify-end">
          <button type="submit" className={button.primary} disabled={saving}>
            <FiCheck size={16} /> {saving ? 'Saving…' : 'Save settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
