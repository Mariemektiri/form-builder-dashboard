'use client';

import type { DraggableProvided, DraggableStateSnapshot } from '@hello-pangea/dnd';
import { FiAlertCircle, FiCopy, FiCornerDownRight, FiTrash2 } from 'react-icons/fi';
import { MdDragIndicator } from 'react-icons/md';
import { FIELD_DEFS } from './fieldTypes';
import type { BuilderField } from './types';

const fauxInput = 'rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-400';

function OptionList({ field, marker }: Readonly<{ field: BuilderField; marker: 'radio' | 'checkbox' }>) {
  const options = (field.options ?? []).filter(Boolean);
  const shown = options.slice(0, 4);
  const followUps = new Set((field.conditionalOptions ?? []).filter((c) => c.inputs.length).map((c) => c.option));
  return (
    <ul className="space-y-1.5">
      {shown.map((opt, i) => (
        <li key={`${opt}-${i}`} className="flex items-center gap-2 text-sm text-slate-600">
          <span className={`h-3.5 w-3.5 shrink-0 border border-slate-300 ${marker === 'radio' ? 'rounded-full' : 'rounded'}`} />
          <span className="truncate">{opt}</span>
          {followUps.has(opt) && <FiCornerDownRight className="shrink-0 text-blue-500" title="Has follow-up questions" />}
        </li>
      ))}
      {options.length > shown.length && <li className="pl-5 text-xs text-slate-400">+{options.length - shown.length} more</li>}
      {field.showOtherOption && (
        <li className="flex items-center gap-2 text-sm italic text-slate-400">
          <span className={`h-3.5 w-3.5 border border-slate-300 ${marker === 'radio' ? 'rounded-full' : 'rounded'}`} />
          Other…
        </li>
      )}
      {options.length === 0 && <li className="text-xs text-amber-600">No options yet</li>}
    </ul>
  );
}

function FieldBody({ field }: Readonly<{ field: BuilderField }>) {
  switch (field.type) {
    case 'text':
    case 'email':
    case 'phone':
    case 'number':
      return <div className={fauxInput}>{{ text: 'Short answer', email: 'name@example.com', phone: 'Phone number', number: '0' }[field.type]}</div>;
    case 'textarea':
      return <div className={`${fauxInput} h-14`}>Long answer</div>;
    case 'date':
      return <div className={`${fauxInput} w-40`}>dd / mm / yyyy</div>;
    case 'time':
      return (
        <div className="flex gap-2">
          <div className={`${fauxInput} w-40`}>dd / mm / yyyy</div>
          <div className={`${fauxInput} w-24`}>--:--</div>
        </div>
      );
    case 'radio':
      return <OptionList field={field} marker="radio" />;
    case 'checkbox':
      return <OptionList field={field} marker="checkbox" />;
    case 'select': {
      const n = (field.conditionalOptions ?? []).filter((c) => c.inputs.length).length;
      return (
        <div className="space-y-2">
          <div className={`${fauxInput} flex items-center justify-between`}>
            <span>{(field.options ?? []).filter(Boolean).length} options</span>
            <span>▾</span>
          </div>
          {n > 0 && (
            <p className="flex items-center gap-1 text-xs text-blue-600">
              <FiCornerDownRight /> {n} option{n > 1 ? 's' : ''} with follow-up questions
            </p>
          )}
        </div>
      );
    }
    case 'yes_no': {
      const inputs = field.conditionalOptions?.[0]?.inputs.length ?? 0;
      return (
        <div className="space-y-2">
          <div className="inline-flex rounded-md border border-slate-200 text-xs">
            <span className="px-3 py-1 text-slate-500">Yes</span>
            <span className="border-l border-slate-200 px-3 py-1 text-slate-500">No</span>
          </div>
          {inputs > 0 && (
            <p className="flex items-center gap-1 text-xs text-blue-600">
              <FiCornerDownRight /> If “Yes”: {inputs} follow-up field{inputs > 1 ? 's' : ''}
            </p>
          )}
        </div>
      );
    }
    case 'question-group': {
      const opts = field.conditionalOptions ?? [];
      return (
        <div className="space-y-2 text-sm text-slate-600">
          <div className="flex gap-4 text-xs text-slate-500">
            <span>○ Oui</span>
            <span>○ Non</span>
          </div>
          <div className="space-y-1 border-l-2 border-blue-100 pl-3">
            <p className="text-xs text-slate-400">If “Oui”:</p>
            {opts.slice(0, 4).map((o, i) => (
              <div key={`${o.option}-${i}`} className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded border border-slate-300" />
                <span className="truncate">{o.option || <em className="text-slate-400">Untitled option</em>}</span>
                <span className="text-xs text-slate-400">
                  {o.inputs.length} detail{o.inputs.length === 1 ? '' : 's'}
                  {o.radioQuestion ? ' + question' : ''}
                </span>
              </div>
            ))}
            {opts.length > 4 && <p className="text-xs text-slate-400">+{opts.length - 4} more</p>}
          </div>
        </div>
      );
    }
  }
}

interface FieldCardProps {
  field: BuilderField;
  provided: DraggableProvided;
  snapshot: DraggableStateSnapshot;
  selected: boolean;
  hasIssue: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export default function FieldCard({
  field,
  provided,
  snapshot,
  selected,
  hasIssue,
  onSelect,
  onDuplicate,
  onDelete,
}: Readonly<FieldCardProps>) {
  const def = FIELD_DEFS[field.type];
  const Icon = def.icon;

  let ring = 'border-slate-200 hover:border-slate-300';
  if (hasIssue) ring = 'border-amber-300';
  if (selected) ring = 'border-blue-500 ring-2 ring-blue-500/20';

  return (
    <div
      ref={provided.innerRef}
      {...provided.draggableProps}
      id={`field-${field.id}`}
      className={`group relative mb-3 rounded-xl border bg-white shadow-sm transition-shadow ${ring} ${
        snapshot.isDragging ? 'rotate-[0.5deg] shadow-xl' : ''
      }`}
    >
      <div
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        onClick={onSelect}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect();
          }
        }}
        className="flex cursor-pointer gap-2 rounded-xl p-4 pl-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <div
          {...provided.dragHandleProps}
          aria-label={`Drag ${field.label || def.name}`}
          className="flex w-6 shrink-0 cursor-grab items-start justify-center pt-0.5 text-slate-300 hover:text-slate-500 active:cursor-grabbing"
        >
          <MdDragIndicator size={18} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-2 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
              <Icon size={11} /> {def.name}
            </span>
            {field.required && (
              <span className="rounded-md bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-red-600">Required</span>
            )}
            {hasIssue && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600">
                <FiAlertCircle size={11} /> Needs attention
              </span>
            )}
          </div>
          <p className="mb-3 text-sm font-medium text-slate-900">
            {field.label || <span className="italic text-slate-400">Untitled question</span>}
          </p>
          <FieldBody field={field} />
        </div>
      </div>

      <div className="absolute right-2 top-2 flex gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 opacity-0 shadow-sm transition group-focus-within:opacity-100 group-hover:opacity-100">
        <button
          type="button"
          onClick={onDuplicate}
          title="Duplicate (Ctrl+D)"
          aria-label="Duplicate field"
          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        >
          <FiCopy size={14} />
        </button>
        <button
          type="button"
          onClick={onDelete}
          title="Delete (Del)"
          aria-label="Delete field"
          className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
        >
          <FiTrash2 size={14} />
        </button>
      </div>
    </div>
  );
}
