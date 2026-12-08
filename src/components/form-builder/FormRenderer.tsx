'use client';

import { useState } from 'react';
import type { BuilderField, BuilderForm } from './types';

const inputCls =
  'block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20';
const subInputCls =
  'block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20';
const choiceCls = 'h-4 w-4 border-slate-300 text-blue-600 focus:ring-blue-500';

type Answers = Record<string, unknown>;

function Label({ field, htmlFor }: Readonly<{ field: BuilderField; htmlFor?: string }>) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-sm font-medium text-slate-800">
      {field.label || <span className="italic text-slate-400">Untitled question</span>}
      {field.required && <span className="ml-0.5 text-red-500">*</span>}
    </label>
  );
}

const PLACEHOLDERS: Partial<Record<BuilderField['type'], string>> = {
  text: 'Your answer',
  textarea: 'Your answer',
  email: 'name@example.com',
  phone: '+212 6 00 00 00 00',
  number: '0',
};

function FieldInput({
  field,
  answers,
  setAnswer,
}: Readonly<{ field: BuilderField; answers: Answers; setAnswer: (key: string, value: unknown) => void }>) {
  const id = `preview-${field.id}`;
  const value = (answers[field.id] as string | undefined) ?? '';

  switch (field.type) {
    case 'text':
    case 'email':
    case 'phone':
    case 'number':
    case 'date': {
      const htmlType = { text: 'text', email: 'email', phone: 'tel', number: 'number', date: 'date' }[field.type];
      return (
        <>
          <Label field={field} htmlFor={id} />
          <input
            id={id}
            type={htmlType}
            className={inputCls}
            placeholder={PLACEHOLDERS[field.type]}
            value={value}
            onChange={(e) => setAnswer(field.id, e.target.value)}
          />
        </>
      );
    }
    case 'textarea':
      return (
        <>
          <Label field={field} htmlFor={id} />
          <textarea
            id={id}
            rows={4}
            className={inputCls}
            placeholder={PLACEHOLDERS.textarea}
            value={value}
            onChange={(e) => setAnswer(field.id, e.target.value)}
          />
        </>
      );
    case 'time': {
      const v = (answers[field.id] as { date?: string; time?: string } | undefined) ?? {};
      return (
        <>
          <Label field={field} />
          <div className="flex gap-3">
            <input
              type="date"
              aria-label={`${field.label} date`}
              className={inputCls}
              value={v.date ?? ''}
              onChange={(e) => setAnswer(field.id, { ...v, date: e.target.value })}
            />
            <input
              type="time"
              aria-label={`${field.label} time`}
              className={inputCls}
              value={v.time ?? ''}
              onChange={(e) => setAnswer(field.id, { ...v, time: e.target.value })}
            />
          </div>
        </>
      );
    }
    case 'radio':
    case 'checkbox': {
      const multi = field.type === 'checkbox';
      const selected = (answers[field.id] as string[] | string | undefined) ?? (multi ? [] : '');
      const isOn = (opt: string) => (multi ? (selected as string[]).includes(opt) : selected === opt);
      const toggle = (opt: string) => {
        if (!multi) return setAnswer(field.id, opt);
        const list = selected as string[];
        setAnswer(field.id, list.includes(opt) ? list.filter((o) => o !== opt) : [...list, opt]);
      };
      const otherKey = `${field.id}-other`;
      const other = (answers[otherKey] as { checked?: boolean; text?: string } | undefined) ?? {};
      return (
        <fieldset>
          <legend className="contents">
            <Label field={field} />
          </legend>
          <div className="space-y-2">
            {(field.options ?? []).filter(Boolean).map((opt) => (
              <label key={opt} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50">
                <input
                  type={multi ? 'checkbox' : 'radio'}
                  name={id}
                  className={`${choiceCls} ${multi ? 'rounded' : ''}`}
                  checked={isOn(opt)}
                  onChange={() => toggle(opt)}
                />
                {opt}
              </label>
            ))}
            {field.showOtherOption && (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm">
                <input
                  type={multi ? 'checkbox' : 'radio'}
                  name={id}
                  aria-label="Other"
                  className={`${choiceCls} ${multi ? 'rounded' : ''}`}
                  checked={Boolean(other.checked)}
                  onChange={(e) => setAnswer(otherKey, { ...other, checked: e.target.checked })}
                />
                <input
                  type="text"
                  placeholder="Other…"
                  className="flex-1 border-0 border-b border-slate-200 bg-transparent px-0 py-0.5 text-sm focus:border-blue-500 focus:ring-0"
                  value={other.text ?? ''}
                  onChange={(e) => setAnswer(otherKey, { checked: true, text: e.target.value })}
                />
              </div>
            )}
          </div>
        </fieldset>
      );
    }
    case 'select': {
      const follow = field.conditionalOptions?.find((c) => c.option === value);
      return (
        <>
          <Label field={field} htmlFor={id} />
          <select id={id} className={inputCls} value={value} onChange={(e) => setAnswer(field.id, e.target.value)}>
            <option value="">Select…</option>
            {(field.options ?? []).filter(Boolean).map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          {follow && follow.inputs.length > 0 && (
            <div className="mt-3 space-y-3 border-l-2 border-blue-200 pl-4">
              {follow.inputs.map((input, i) => (
                <div key={`${input.label}-${i}`}>
                  <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">{input.label}</span>
                  <input type="text" aria-label={input.label} className={subInputCls} />
                </div>
              ))}
            </div>
          )}
        </>
      );
    }
    case 'yes_no': {
      const cond = field.conditionalOptions?.[0];
      const choices = cond?.radioOptions?.length ? cond.radioOptions : ['Yes', 'No'];
      return (
        <fieldset>
          <legend className="contents">
            <Label field={field} />
          </legend>
          <div className="inline-flex rounded-lg border border-slate-300 p-0.5">
            {choices.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setAnswer(field.id, opt)}
                className={`rounded-md px-5 py-1.5 text-sm font-medium transition ${
                  value === opt ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
          {value.toLowerCase() === 'yes' && cond && cond.inputs.length > 0 && (
            <div className="mt-3 space-y-3 border-l-2 border-blue-200 pl-4">
              {cond.radioQuestion && <p className="text-sm font-medium text-slate-700">{cond.radioQuestion}</p>}
              {cond.inputs.map((input, i) => (
                <div key={`${input.label}-${i}`}>
                  <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">{input.label}</span>
                  <input type="text" aria-label={input.label} className={subInputCls} />
                </div>
              ))}
            </div>
          )}
        </fieldset>
      );
    }
    case 'question-group': {
      const ouiNon = (answers[field.id] as string | undefined) ?? '';
      const checkedKey = `${field.id}-checked`;
      const checked = (answers[checkedKey] as number[] | undefined) ?? [];
      return (
        <fieldset className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <legend className="contents">
            <Label field={field} />
          </legend>
          <div className="mb-3 flex gap-6">
            {['Oui', 'Non'].map((opt) => (
              <label key={opt} className="flex items-center gap-2 text-sm">
                <input type="radio" name={id} className={choiceCls} checked={ouiNon === opt} onChange={() => setAnswer(field.id, opt)} />
                {opt}
              </label>
            ))}
          </div>
          {ouiNon === 'Oui' && (
            <div className="space-y-3">
              {(field.conditionalOptions ?? []).map((opt, optIdx) => {
                const on = checked.includes(optIdx);
                return (
                  <div key={`${opt.option}-${optIdx}`} className="rounded-lg border border-slate-200 bg-white p-3">
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        className={`${choiceCls} rounded`}
                        checked={on}
                        onChange={() =>
                          setAnswer(checkedKey, on ? checked.filter((i) => i !== optIdx) : [...checked, optIdx])
                        }
                      />
                      {opt.option || <span className="italic text-slate-400">Untitled option</span>}
                    </label>
                    {on && (
                      <div className="mt-3 space-y-3 pl-6">
                        {opt.inputs.map((input, i) => (
                          <div key={`${input.label}-${i}`}>
                            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">
                              {input.label}
                            </span>
                            <input type="text" aria-label={input.label} className={subInputCls} />
                          </div>
                        ))}
                        {opt.radioQuestion && (
                          <div className="border-t border-slate-100 pt-3">
                            <p className="mb-2 text-sm font-medium text-slate-700">{opt.radioQuestion}</p>
                            <div className="flex flex-wrap gap-4">
                              {(opt.radioOptions ?? []).filter(Boolean).map((r) => (
                                <label key={r} className="flex items-center gap-2 text-sm">
                                  <input type="radio" name={`${id}-${optIdx}`} className={choiceCls} />
                                  {r}
                                </label>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </fieldset>
      );
    }
  }
}

/** Rendu interactif d'un formulaire (aperçu) : les réponses restent locales, rien n'est envoyé. */
export default function FormRenderer({ form, note }: Readonly<{ form: BuilderForm; note?: string }>) {
  const [answers, setAnswers] = useState<Answers>({});
  const setAnswer = (key: string, value: unknown) => setAnswers((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="h-2 bg-gradient-to-r from-blue-600 to-indigo-500" />
      <div className="border-b border-slate-100 px-8 py-7">
        <h1 className="text-2xl font-semibold text-slate-900">{form.title || 'Untitled form'}</h1>
        {form.description && <p className="mt-2 whitespace-pre-line text-slate-600">{form.description}</p>}
        {note && <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{note}</p>}
      </div>

      {form.sections.map((section, si) => (
        <section key={section.id} className="border-b border-slate-100 px-8 py-7 last:border-b-0">
          <div className="mb-6 flex items-center gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 text-xs font-semibold text-blue-700">
              {si + 1}
            </span>
            <h2 className="text-lg font-semibold text-slate-900">{section.title}</h2>
          </div>
          {section.fields.length === 0 ? (
            <p className="text-sm italic text-slate-400">This section has no fields yet.</p>
          ) : (
            <div className="space-y-6">
              {section.fields.map((field) => (
                <div key={field.id}>
                  <FieldInput field={field} answers={answers} setAnswer={setAnswer} />
                </div>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
