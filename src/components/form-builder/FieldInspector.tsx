'use client';

import { Draggable, Droppable } from '@hello-pangea/dnd';
import { useState } from 'react';
import { FiCopy, FiCornerDownRight, FiList, FiPlus, FiTrash2, FiX } from 'react-icons/fi';
import { MdDragIndicator } from 'react-icons/md';
import { FIELD_DEFS, compatibleTypes, hasOptions } from './fieldTypes';
import type { BuilderField, ConditionalOption, FieldType } from './types';

type Update = (updater: (f: BuilderField) => BuilderField, key?: string) => void;

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20';
const smallInputCls =
  'w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20';
const iconBtn = 'rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700';
const addBtn = 'inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700';

function Section({ title, hint, children }: Readonly<{ title: string; hint?: string; children: React.ReactNode }>) {
  return (
    <div className="border-b border-slate-100 px-5 py-4">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
      <div className="mt-3">{children}</div>
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  description,
}: Readonly<{ checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }>) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-medium text-slate-800">{label}</span>
        {description && <span className="block text-xs text-slate-500">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? 'bg-blue-600' : 'bg-slate-300'}`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-4' : 'translate-x-0.5'}`}
        />
      </button>
    </label>
  );
}

/** Liste de textes simple (libellés de suivi, choix d'une sous-question). */
function StringList({
  items,
  onChange,
  placeholder,
  addLabel,
  historyKey,
}: Readonly<{
  items: string[];
  onChange: (items: string[], key?: string) => void;
  placeholder: string;
  addLabel: string;
  historyKey: string;
}>) {
  return (
    <div className="space-y-1.5">
      {items.map((item, i) => (
        <div key={`${historyKey}-${i}`} className="flex items-center gap-1.5">
          <input
            className={smallInputCls}
            value={item}
            placeholder={placeholder}
            onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)), `${historyKey}:${i}`)}
          />
          <button type="button" aria-label="Remove" className={iconBtn} onClick={() => onChange(items.filter((_, j) => j !== i))}>
            <FiX size={14} />
          </button>
        </div>
      ))}
      <button type="button" className={addBtn} onClick={() => onChange([...items, ''])}>
        <FiPlus size={14} /> {addLabel}
      </button>
    </div>
  );
}

function OptionsEditor({ field, update }: Readonly<{ field: BuilderField; update: Update }>) {
  const [bulk, setBulk] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [openFollowUp, setOpenFollowUp] = useState<number | null>(null);
  const options = field.options ?? [];
  const conds = field.conditionalOptions ?? [];
  const isSelect = field.type === 'select';

  const renameOption = (i: number, value: string) =>
    update((f) => {
      const old = (f.options ?? [])[i];
      return {
        ...f,
        options: (f.options ?? []).map((o, j) => (j === i ? value : o)),
        // Les questions de suivi d'un menu déroulant suivent l'option renommée.
        conditionalOptions: f.conditionalOptions?.map((c) => (c.option === old ? { ...c, option: value } : c)),
      };
    }, `${field.id}:option:${i}`);

  const removeOption = (i: number) =>
    update((f) => {
      const old = (f.options ?? [])[i];
      return {
        ...f,
        options: (f.options ?? []).filter((_, j) => j !== i),
        conditionalOptions: f.conditionalOptions?.filter((c) => c.option !== old),
      };
    });

  const followUpsOf = (opt: string) => conds.find((c) => c.option === opt)?.inputs.map((x) => x.label) ?? [];
  const setFollowUps = (opt: string, labels: string[], key?: string) =>
    update((f) => {
      const rest = (f.conditionalOptions ?? []).filter((c) => c.option !== opt);
      const next: ConditionalOption[] = labels.length
        ? [...rest, { option: opt, inputs: labels.map((label) => ({ label })), radioQuestion: '', radioOptions: [] }]
        : rest;
      return { ...f, conditionalOptions: next };
    }, key);

  if (bulk) {
    return (
      <div className="space-y-2">
        <textarea
          className={`${inputCls} font-mono`}
          rows={8}
          value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
          aria-label="Options, one per line"
        />
        <div className="flex justify-end gap-2">
          <button type="button" className="rounded-lg px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100" onClick={() => setBulk(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
            onClick={() => {
              const lines = bulkText.split('\n').map((l) => l.trim()).filter(Boolean);
              update((f) => ({
                ...f,
                options: lines,
                conditionalOptions: f.conditionalOptions?.filter((c) => lines.includes(c.option)),
              }));
              setBulk(false);
            }}
          >
            Apply
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Droppable droppableId={`options:${field.id}`} type="OPTION">
        {(provided) => (
          <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-1.5">
            {options.map((opt, i) => {
              const followUps = isSelect ? followUpsOf(opt) : [];
              return (
                <Draggable key={`opt-${field.id}-${i}`} draggableId={`opt-${field.id}-${i}`} index={i}>
                  {(p, snap) => (
                    <div ref={p.innerRef} {...p.draggableProps} className={`rounded-lg ${snap.isDragging ? 'bg-white shadow-lg' : ''}`}>
                      <div className="flex items-center gap-1">
                        <span {...p.dragHandleProps} aria-label="Reorder option" className="cursor-grab text-slate-300 hover:text-slate-500">
                          <MdDragIndicator size={16} />
                        </span>
                        <input
                          className={smallInputCls}
                          value={opt}
                          placeholder={`Option ${i + 1}`}
                          onChange={(e) => renameOption(i, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              update((f) => {
                                const next = [...(f.options ?? [])];
                                next.splice(i + 1, 0, '');
                                return { ...f, options: next };
                              });
                            }
                          }}
                        />
                        {isSelect && (
                          <button
                            type="button"
                            title="Follow-up questions for this option"
                            aria-label="Follow-up questions"
                            className={`${iconBtn} ${followUps.length ? 'text-blue-600' : ''}`}
                            onClick={() => setOpenFollowUp(openFollowUp === i ? null : i)}
                          >
                            <FiCornerDownRight size={14} />
                          </button>
                        )}
                        <button type="button" aria-label="Remove option" className={iconBtn} onClick={() => removeOption(i)}>
                          <FiX size={14} />
                        </button>
                      </div>
                      {isSelect && openFollowUp === i && (
                        <div className="ml-5 mt-2 rounded-lg border border-blue-100 bg-blue-50/50 p-3">
                          <p className="mb-2 text-xs text-slate-600">
                            Extra fields shown when “{opt || `Option ${i + 1}`}” is picked:
                          </p>
                          <StringList
                            items={followUps}
                            historyKey={`${field.id}:follow:${i}`}
                            placeholder="Field label"
                            addLabel="Add follow-up field"
                            onChange={(labels, key) => setFollowUps(opt, labels, key)}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </Draggable>
              );
            })}
            {provided.placeholder}
          </div>
        )}
      </Droppable>

      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          className={addBtn}
          onClick={() => update((f) => ({ ...f, options: [...(f.options ?? []), `Option ${(f.options ?? []).length + 1}`] }))}
        >
          <FiPlus size={14} /> Add option
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
          onClick={() => {
            setBulkText(options.join('\n'));
            setBulk(true);
          }}
        >
          <FiList size={12} /> Bulk edit
        </button>
      </div>

      {field.type !== 'select' && (
        <div className="pt-3">
          <Switch
            label="“Other” option"
            description="Lets people type their own answer"
            checked={Boolean(field.showOtherOption)}
            onChange={(v) => update((f) => ({ ...f, showOtherOption: v }))}
          />
        </div>
      )}
    </div>
  );
}

function YesNoEditor({ field, update }: Readonly<{ field: BuilderField; update: Update }>) {
  const cond = field.conditionalOptions?.[0] ?? { option: 'Yes', inputs: [], radioQuestion: '', radioOptions: ['Yes', 'No'] };
  const setCond = (patch: Partial<ConditionalOption>, key?: string) =>
    update((f) => ({ ...f, conditionalOptions: [{ ...cond, radioOptions: ['Yes', 'No'], ...patch }] }), key);

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor={`${field.id}-prompt`} className="mb-1 block text-xs font-medium text-slate-600">
          Prompt shown above the follow-up fields
        </label>
        <input
          id={`${field.id}-prompt`}
          className={smallInputCls}
          value={cond.radioQuestion ?? ''}
          placeholder="e.g. Please give more details"
          onChange={(e) => setCond({ radioQuestion: e.target.value }, `${field.id}:prompt`)}
        />
      </div>
      <div>
        <p className="mb-1 text-xs font-medium text-slate-600">Follow-up fields</p>
        <StringList
          items={cond.inputs.map((i) => i.label)}
          historyKey={`${field.id}:yes`}
          placeholder="Field label"
          addLabel="Add follow-up field"
          onChange={(labels, key) => setCond({ inputs: labels.map((label) => ({ label })) }, key)}
        />
      </div>
    </div>
  );
}

function GroupEditor({ field, update }: Readonly<{ field: BuilderField; update: Update }>) {
  const conds = field.conditionalOptions ?? [];
  const setAt = (i: number, patch: Partial<ConditionalOption>, key?: string) =>
    update((f) => ({ ...f, conditionalOptions: (f.conditionalOptions ?? []).map((c, j) => (j === i ? { ...c, ...patch } : c)) }), key);

  return (
    <div className="space-y-3">
      {conds.map((c, i) => (
        <div key={`${field.id}-cond-${i}`} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
          <div className="flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 shrink-0 rounded border border-slate-300 bg-white" />
            <input
              className={smallInputCls}
              value={c.option}
              placeholder={`Option ${i + 1}`}
              onChange={(e) => setAt(i, { option: e.target.value }, `${field.id}:cond:${i}`)}
            />
            <button
              type="button"
              aria-label="Remove option"
              className={iconBtn}
              onClick={() => update((f) => ({ ...f, conditionalOptions: (f.conditionalOptions ?? []).filter((_, j) => j !== i) }))}
            >
              <FiTrash2 size={14} />
            </button>
          </div>
          <div className="mt-3 space-y-3 pl-5">
            <div>
              <p className="mb-1 text-xs font-medium text-slate-600">Details to collect when ticked</p>
              <StringList
                items={c.inputs.map((x) => x.label)}
                historyKey={`${field.id}:cond:${i}:inputs`}
                placeholder="Field label"
                addLabel="Add detail field"
                onChange={(labels, key) => setAt(i, { inputs: labels.map((label) => ({ label })) }, key)}
              />
            </div>
            <div>
              <label htmlFor={`${field.id}-rq-${i}`} className="mb-1 block text-xs font-medium text-slate-600">
                Extra single-choice question (optional)
              </label>
              <input
                id={`${field.id}-rq-${i}`}
                className={smallInputCls}
                value={c.radioQuestion ?? ''}
                placeholder="e.g. How urgent is it?"
                onChange={(e) => setAt(i, { radioQuestion: e.target.value }, `${field.id}:cond:${i}:rq`)}
              />
              {(c.radioQuestion ?? '').trim() && (
                <div className="mt-2">
                  <StringList
                    items={c.radioOptions ?? []}
                    historyKey={`${field.id}:cond:${i}:ro`}
                    placeholder="Choice"
                    addLabel="Add choice"
                    onChange={(radioOptions, key) => setAt(i, { radioOptions }, key)}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
      <button
        type="button"
        className={addBtn}
        onClick={() =>
          update((f) => ({
            ...f,
            conditionalOptions: [
              ...(f.conditionalOptions ?? []),
              { option: `Option ${(f.conditionalOptions ?? []).length + 1}`, inputs: [{ label: 'Details' }], radioQuestion: '', radioOptions: [] },
            ],
          }))
        }
      >
        <FiPlus size={14} /> Add option
      </button>
    </div>
  );
}

interface InspectorProps {
  field: BuilderField;
  update: Update;
  onChangeType: (type: FieldType) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export default function FieldInspector({ field, update, onChangeType, onDuplicate, onDelete, onClose }: Readonly<InspectorProps>) {
  const def = FIELD_DEFS[field.type];
  const Icon = def.icon;
  const family = compatibleTypes(field.type);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <Icon size={16} />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">{def.name}</p>
            <p className="text-xs text-slate-500">{def.description}</p>
          </div>
        </div>
        <button type="button" aria-label="Close settings" className={iconBtn} onClick={onClose}>
          <FiX size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <Section title="Question">
          <textarea
            className={inputCls}
            rows={2}
            value={field.label}
            placeholder="Type your question"
            aria-label="Question text"
            onChange={(e) => update((f) => ({ ...f, label: e.target.value }), `${field.id}:label`)}
          />
        </Section>

        <Section title="Settings">
          <div className="space-y-4">
            <Switch
              label="Required"
              description="Respondents must answer this question"
              checked={field.required}
              onChange={(v) => update((f) => ({ ...f, required: v }))}
            />
            {family.length > 1 && (
              <div>
                <label htmlFor={`${field.id}-type`} className="mb-1 block text-sm font-medium text-slate-800">
                  Field type
                </label>
                <select
                  id={`${field.id}-type`}
                  className={inputCls}
                  value={field.type}
                  onChange={(e) => onChangeType(e.target.value as FieldType)}
                >
                  {family.map((t) => (
                    <option key={t} value={t}>
                      {FIELD_DEFS[t].name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </Section>

        {hasOptions(field.type) && (
          <Section title="Options" hint="Drag to reorder. Press Enter to add the next option.">
            <OptionsEditor field={field} update={update} />
          </Section>
        )}

        {field.type === 'yes_no' && (
          <Section title="If the answer is “Yes”">
            <YesNoEditor field={field} update={update} />
          </Section>
        )}

        {field.type === 'question-group' && (
          <Section
            title="Options shown on “Oui”"
            hint="People answer Oui/Non first. On “Oui” they tick the options that apply and fill in the details."
          >
            <GroupEditor field={field} update={update} />
          </Section>
        )}
      </div>

      <div className="flex gap-2 border-t border-slate-200 p-4">
        <button
          type="button"
          onClick={onDuplicate}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <FiCopy size={14} /> Duplicate
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
        >
          <FiTrash2 size={14} /> Delete
        </button>
      </div>
    </div>
  );
}
