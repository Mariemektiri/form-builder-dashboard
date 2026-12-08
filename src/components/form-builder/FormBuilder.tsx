'use client';

import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FiAlertTriangle,
  FiArrowLeft,
  FiCheck,
  FiChevronDown,
  FiChevronRight,
  FiCopy,
  FiCornerUpLeft,
  FiCornerUpRight,
  FiEdit3,
  FiEye,
  FiLayers,
  FiMonitor,
  FiPlus,
  FiSave,
  FiSearch,
  FiSmartphone,
  FiTrash2,
} from 'react-icons/fi';
import { MdDragIndicator } from 'react-icons/md';
import { apiFetch } from '@/lib/api';
import FieldCard from './FieldCard';
import FieldInspector from './FieldInspector';
import FormRenderer from './FormRenderer';
import { FIELD_DEFS, FIELD_GROUPS, FIELD_TYPES } from './fieldTypes';
import type { ApiForm, BuilderField, BuilderForm, BuilderSection, FieldType } from './types';
import { useHistory } from './useHistory';
import {
  changeFieldType,
  countFields,
  createField,
  createSection,
  duplicateField,
  duplicateSection,
  emptyForm,
  fromApi,
  reorder,
  toApi,
  validateForm,
} from './utils';

const DRAFT_KEY = 'form-builder:draft:new';
const DASHBOARD = '/dashboard/super-admin';

type Toast = { message: string; tone: 'success' | 'error' } | null;
interface Draft {
  form: BuilderForm;
  savedAt: number;
}

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

function readDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as Draft;
    const hasContent = draft.form.title.trim() || draft.form.sections.some((s) => s.fields.length);
    return hasContent ? draft : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------

function Palette({ onAdd }: Readonly<{ onAdd: (type: FieldType) => void }>) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const matches = (t: FieldType) =>
    !q || FIELD_DEFS[t].name.toLowerCase().includes(q) || FIELD_DEFS[t].description.toLowerCase().includes(q);

  return (
    <aside className="flex w-72 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="border-b border-slate-200 p-4">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">Fields</h2>
        <div className="relative">
          <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search fields"
            aria-label="Search fields"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {FIELD_GROUPS.map((group) => {
          const types = FIELD_TYPES.filter((t) => FIELD_DEFS[t].group === group && matches(t));
          if (types.length === 0) return null;
          return (
            <div key={group}>
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{group}</h3>
              <Droppable droppableId={`palette:${group}`} type="FIELD" isDropDisabled>
                {(provided) => (
                  <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-1.5">
                    {types.map((t, i) => {
                      const def = FIELD_DEFS[t];
                      const Icon = def.icon;
                      const chip = (
                        <>
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600 group-hover:bg-blue-50 group-hover:text-blue-600">
                            <Icon size={15} />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-medium text-slate-800">{def.name}</span>
                            <span className="block truncate text-xs text-slate-500">{def.description}</span>
                          </span>
                        </>
                      );
                      const chipCls =
                        'group flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left';
                      return (
                        <Draggable key={t} draggableId={`palette:${t}`} index={i}>
                          {(p, snap) => (
                            <>
                              <div
                                ref={p.innerRef}
                                {...p.draggableProps}
                                {...p.dragHandleProps}
                                role="button"
                                onClick={() => onAdd(t)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') onAdd(t);
                                }}
                                title="Click to add, or drag onto the canvas"
                                className={`${chipCls} cursor-grab transition hover:border-blue-300 hover:shadow-sm ${
                                  snap.isDragging ? 'w-64 border-blue-400 shadow-xl' : ''
                                }`}
                              >
                                {chip}
                              </div>
                              {/* Copie laissée en place pendant le glisser */}
                              {snap.isDragging && <div className={`${chipCls} opacity-50`}>{chip}</div>}
                            </>
                          )}
                        </Draggable>
                      );
                    })}
                    <div className="hidden">{provided.placeholder}</div>
                  </div>
                )}
              </Droppable>
            </div>
          );
        })}
        {FIELD_TYPES.every((t) => !matches(t)) && <p className="text-sm text-slate-500">No field matches “{query}”.</p>}
      </div>

      <p className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">Click a field to add it, or drag it where you want it.</p>
    </aside>
  );
}

function Overview({ form }: Readonly<{ form: BuilderForm }>) {
  const stats = countFields(form);
  const shortcuts: [string, string][] = [
    ['Ctrl + S', 'Save'],
    ['Ctrl + Z', 'Undo'],
    ['Ctrl + Shift + Z', 'Redo'],
    ['Ctrl + D', 'Duplicate field'],
    ['Delete', 'Delete field'],
    ['Esc', 'Deselect'],
  ];
  return (
    <div className="p-5">
      <h2 className="text-sm font-semibold text-slate-900">Form overview</h2>
      <p className="mt-1 text-xs text-slate-500">Select a field on the canvas to edit its settings.</p>
      <dl className="mt-4 grid grid-cols-3 gap-2">
        {(
          [
            ['Sections', stats.sections],
            ['Fields', stats.fields],
            ['Required', stats.required],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-lg border border-slate-200 p-3">
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="text-xl font-semibold tabular-nums text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mb-2 mt-6 text-xs font-semibold uppercase tracking-wide text-slate-500">Keyboard shortcuts</h3>
      <ul className="space-y-1.5 text-sm">
        {shortcuts.map(([keys, label]) => (
          <li key={keys} className="flex items-center justify-between">
            <span className="text-slate-600">{label}</span>
            <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-sans text-xs text-slate-600">{keys}</kbd>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------

export default function FormBuilder({ formId }: Readonly<{ formId?: string }>) {
  const router = useRouter();
  const isEdit = Boolean(formId);

  const history = useHistory<BuilderForm>(emptyForm());
  const form = history.value;
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(history.value));
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>(isEdit ? 'loading' : 'ready');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<'build' | 'preview'>('build');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [showIssues, setShowIssues] = useState(false);
  const [toast, setToast] = useState<Toast>(null);
  const [draft, setDraft] = useState<Draft | null>(null);

  const json = useMemo(() => JSON.stringify(form), [form]);
  const dirty = json !== savedJson;
  const issues = useMemo(() => validateForm(form), [form]);
  const issueFields = useMemo(() => new Set(issues.map((i) => i.fieldId).filter(Boolean)), [issues]);

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => setToast({ message, tone }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Accès réservé au super-admin (l'API le vérifie aussi).
  useEffect(() => {
    if (sessionStorage.getItem('userRole') !== 'superadmin') router.replace('/login');
  }, [router]);

  // Chargement (édition) ou brouillon local (création).
  const load = useCallback(async () => {
    if (!formId) return;
    setLoadState('loading');
    try {
      const res = await apiFetch(`/api/forms/${formId}`);
      if (!res.ok) throw new Error(String(res.status));
      const loaded = fromApi((await res.json()) as ApiForm);
      history.reset(loaded);
      setSavedJson(JSON.stringify(loaded));
      setLoadState('ready');
    } catch {
      setLoadState('error');
    }
  }, [formId, history.reset]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (isEdit) load();
    else setDraft(readDraft());
  }, [isEdit, load]);

  // Sauvegarde automatique du brouillon (création uniquement).
  useEffect(() => {
    if (isEdit || !dirty) return;
    const t = setTimeout(() => {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ form, savedAt: Date.now() } satisfies Draft));
    }, 800);
    return () => clearTimeout(t);
  }, [form, dirty, isEdit]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // ---------- Modifications ----------

  const setSections = (updater: (s: BuilderSection[]) => BuilderSection[], key?: string) =>
    history.set((f) => ({ ...f, sections: updater(f.sections) }), key);

  const updateField = (fieldId: string, updater: (f: BuilderField) => BuilderField, key?: string) =>
    setSections((sections) =>
      sections.map((s) => (s.fields.some((f) => f.id === fieldId) ? { ...s, fields: s.fields.map((f) => (f.id === fieldId ? updater(f) : f)) } : s)),
      key
    );

  const locate = (fieldId: string | null) => {
    if (!fieldId) return null;
    for (const s of form.sections) {
      const index = s.fields.findIndex((f) => f.id === fieldId);
      if (index !== -1) return { section: s, index, field: s.fields[index] };
    }
    return null;
  };
  const selected = locate(selectedId);

  const reveal = (fieldId: string) =>
    setTimeout(() => document.getElementById(`field-${fieldId}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);

  const addField = (type: FieldType, sectionId?: string, index?: number) => {
    const field = createField(type);
    const at = locate(selectedId);
    setSections((sections) => {
      const list = sections.length ? sections : [createSection(0)];
      const targetId = sectionId ?? at?.section.id ?? list[list.length - 1].id;
      return list.map((s) => {
        if (s.id !== targetId) return s;
        let pos = index ?? (at && at.section.id === s.id ? at.index + 1 : s.fields.length);
        if (collapsed.has(s.id)) pos = s.fields.length;
        const fields = [...s.fields];
        fields.splice(pos, 0, field);
        return { ...s, fields };
      });
    });
    const target = sectionId ?? at?.section.id;
    if (target && collapsed.has(target)) {
      setCollapsed((c) => {
        const n = new Set(c);
        n.delete(target);
        return n;
      });
    }
    setSelectedId(field.id);
    reveal(field.id);
  };

  const deleteField = (fieldId: string) => {
    const at = locate(fieldId);
    if (!at) return;
    const neighbour = at.section.fields[at.index + 1] ?? at.section.fields[at.index - 1];
    setSections((sections) => sections.map((s) => ({ ...s, fields: s.fields.filter((f) => f.id !== fieldId) })));
    setSelectedId(neighbour?.id ?? null);
  };

  const duplicate = (fieldId: string) => {
    const at = locate(fieldId);
    if (!at) return;
    const copy = duplicateField(at.field);
    setSections((sections) =>
      sections.map((s) => {
        if (s.id !== at.section.id) return s;
        const fields = [...s.fields];
        fields.splice(at.index + 1, 0, copy);
        return { ...s, fields };
      })
    );
    setSelectedId(copy.id);
    reveal(copy.id);
  };

  const changeType = (fieldId: string, type: FieldType) => {
    const at = locate(fieldId);
    if (!at || at.field.type === type) return;
    const next = changeFieldType(at.field, type);
    setSections((sections) => sections.map((s) => ({ ...s, fields: s.fields.map((f) => (f.id === fieldId ? next : f)) })));
    setSelectedId(next.id);
  };

  const addSection = () => {
    const section = createSection(form.sections.length);
    setSections((sections) => [...sections, section]);
    setTimeout(() => document.getElementById(`section-${section.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  const deleteSection = (section: BuilderSection) => {
    if (section.fields.length && !confirm(`Delete “${section.title}” and its ${section.fields.length} field(s)? You can undo this.`)) return;
    if (selected?.section.id === section.id) setSelectedId(null);
    setSections((sections) => sections.filter((s) => s.id !== section.id));
  };

  const toggleCollapse = (id: string) =>
    setCollapsed((c) => {
      const n = new Set(c);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const onDragEnd = ({ source, destination, type, draggableId }: DropResult) => {
    if (!destination) return;

    if (type === 'SECTION') {
      if (source.index !== destination.index) setSections((s) => reorder(s, source.index, destination.index));
      return;
    }

    if (type === 'OPTION') {
      if (source.index === destination.index) return;
      const fieldId = source.droppableId.slice('options:'.length);
      updateField(fieldId, (f) => ({ ...f, options: reorder(f.options ?? [], source.index, destination.index) }));
      return;
    }

    const toId = destination.droppableId.slice('section:'.length);
    const toIndex = collapsed.has(toId) ? Number.MAX_SAFE_INTEGER : destination.index;

    if (source.droppableId.startsWith('palette:')) {
      addField(draggableId.slice('palette:'.length) as FieldType, toId, toIndex);
      return;
    }

    const fromId = source.droppableId.slice('section:'.length);
    if (fromId === toId && source.index === destination.index) return;
    setSections((sections) => {
      const moved = sections.find((s) => s.id === fromId)?.fields[source.index];
      if (!moved) return sections;
      return sections.map((s) => {
        let fields = s.id === fromId ? s.fields.filter((_, i) => i !== source.index) : s.fields;
        if (s.id === toId) {
          fields = [...fields];
          fields.splice(Math.min(toIndex, fields.length), 0, moved);
        }
        return fields === s.fields ? s : { ...s, fields };
      });
    });
  };

  // ---------- Enregistrement ----------

  const save = async () => {
    if (saving) return;
    setAttempted(true);
    if (issues.length) {
      setShowIssues(true);
      notify(`Fix ${issues.length} issue${issues.length > 1 ? 's' : ''} before saving.`, 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch(isEdit ? `/api/forms/${formId}` : '/api/forms', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toApi(form)),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) throw new Error(data.message || `Save failed (${res.status})`);

      if (isEdit) {
        await load(); // récupère les ids des nouveaux champs
        notify('Changes saved');
      } else {
        localStorage.removeItem(DRAFT_KEY);
        setSavedJson(json);
        notify('Form created');
        router.push(DASHBOARD);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const leave = () => {
    if (dirty && !confirm('You have unsaved changes. Leave anyway?')) return;
    router.push(DASHBOARD);
  };

  // Raccourcis clavier : on lit l'état courant via une ref pour ne brancher l'écouteur qu'une fois.
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandler.current = (e: KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    const typing = isTyping(e.target);
    const key = e.key.toLowerCase();

    if (mod && key === 's') {
      e.preventDefault();
      save();
    } else if (mod && !typing && (key === 'y' || (key === 'z' && e.shiftKey))) {
      e.preventDefault();
      history.redo();
    } else if (mod && !typing && key === 'z') {
      e.preventDefault();
      history.undo();
    } else if (mod && !typing && key === 'd' && selectedId && mode === 'build') {
      e.preventDefault();
      duplicate(selectedId);
    } else if (!typing && (e.key === 'Delete' || e.key === 'Backspace') && selectedId && mode === 'build') {
      e.preventDefault();
      deleteField(selectedId);
    } else if (e.key === 'Escape' && !typing) {
      if (mode === 'preview') setMode('build');
      else setSelectedId(null);
    }
  };
  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandler.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  // ---------- Rendu ----------

  if (loadState !== 'ready') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-50">
        {loadState === 'loading' ? (
          <div className="flex items-center gap-3 text-slate-600">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
            Loading form…
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <p className="font-medium text-slate-900">This form could not be loaded.</p>
            <div className="mt-4 flex justify-center gap-2">
              <button type="button" onClick={() => router.push(DASHBOARD)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
                Back
              </button>
              <button type="button" onClick={load} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white">
                Retry
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  let status = { text: 'New form', dot: 'bg-slate-300' };
  if (saving) status = { text: 'Saving…', dot: 'bg-blue-500 animate-pulse' };
  else if (dirty) status = { text: isEdit ? 'Unsaved changes' : 'Draft (saved on this device)', dot: 'bg-amber-400' };
  else if (isEdit) status = { text: 'All changes saved', dot: 'bg-emerald-500' };

  const segBtn = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
      active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
    }`;
  const toolBtn =
    'rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent';

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-50 text-slate-900">
      {/* Barre du haut */}
      <header className="flex h-14 shrink-0 items-center gap-4 border-b border-slate-200 bg-white px-4">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button type="button" onClick={leave} aria-label="Back to dashboard" className={toolBtn}>
            <FiArrowLeft size={18} />
          </button>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{form.title.trim() || 'Untitled form'}</p>
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
              {status.text}
            </p>
          </div>
        </div>

        <div className="flex rounded-lg bg-slate-100 p-0.5">
          <button type="button" className={segBtn(mode === 'build')} onClick={() => setMode('build')}>
            <FiEdit3 size={14} /> Build
          </button>
          <button type="button" className={segBtn(mode === 'preview')} onClick={() => setMode('preview')}>
            <FiEye size={14} /> Preview
          </button>
        </div>

        <div className="flex flex-1 items-center justify-end gap-1">
          <button type="button" className={toolBtn} onClick={history.undo} disabled={!history.canUndo} title="Undo (Ctrl+Z)" aria-label="Undo">
            <FiCornerUpLeft size={17} />
          </button>
          <button type="button" className={toolBtn} onClick={history.redo} disabled={!history.canRedo} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">
            <FiCornerUpRight size={17} />
          </button>

          <div className="relative ml-1">
            <button
              type="button"
              onClick={() => setShowIssues((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium ${
                issues.length ? 'text-amber-700 hover:bg-amber-50' : 'text-emerald-700 hover:bg-emerald-50'
              }`}
              aria-expanded={showIssues}
            >
              {issues.length ? <FiAlertTriangle size={15} /> : <FiCheck size={15} />}
              {issues.length ? `${issues.length} issue${issues.length > 1 ? 's' : ''}` : 'Ready'}
            </button>
            {showIssues && (
              <div className="absolute right-0 top-full z-20 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                {issues.length === 0 ? (
                  <p className="p-2 text-sm text-slate-600">No problems found. The form is ready to save.</p>
                ) : (
                  <ul>
                    {issues.map((issue, i) => (
                      <li key={`${issue.message}-${i}`}>
                        <button
                          type="button"
                          className="flex w-full items-start gap-2 rounded-lg p-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                          onClick={() => {
                            setMode('build');
                            setShowIssues(false);
                            if (issue.fieldId) {
                              setSelectedId(issue.fieldId);
                              reveal(issue.fieldId);
                            }
                          }}
                        >
                          <FiAlertTriangle className="mt-0.5 shrink-0 text-amber-500" size={14} />
                          {issue.message}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={save}
            disabled={saving || (isEdit && !dirty)}
            className="ml-2 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FiSave size={15} />
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Publish form'}
          </button>
        </div>
      </header>

      {draft && !isEdit && (
        <div className="flex items-center justify-between gap-4 border-b border-amber-200 bg-amber-50 px-6 py-2.5 text-sm text-amber-900">
          <span>You have an unsaved draft from {new Date(draft.savedAt).toLocaleString()}.</span>
          <span className="flex gap-2">
            <button
              type="button"
              className="rounded-md px-3 py-1 font-medium hover:bg-amber-100"
              onClick={() => {
                localStorage.removeItem(DRAFT_KEY);
                setDraft(null);
              }}
            >
              Discard
            </button>
            <button
              type="button"
              className="rounded-md bg-amber-600 px-3 py-1 font-medium text-white hover:bg-amber-700"
              onClick={() => {
                history.reset(draft.form);
                setDraft(null);
              }}
            >
              Restore draft
            </button>
          </span>
        </div>
      )}

      {mode === 'preview' ? (
        <div className="flex-1 overflow-y-auto">
          <div className="sticky top-0 z-10 flex justify-center border-b border-slate-200 bg-slate-50/90 py-3 backdrop-blur">
            <div className="flex rounded-lg bg-slate-200/70 p-0.5">
              <button type="button" className={segBtn(device === 'desktop')} onClick={() => setDevice('desktop')}>
                <FiMonitor size={14} /> Desktop
              </button>
              <button type="button" className={segBtn(device === 'mobile')} onClick={() => setDevice('mobile')}>
                <FiSmartphone size={14} /> Mobile
              </button>
            </div>
          </div>
          <div className="flex justify-center px-6 py-10">
            {device === 'desktop' ? (
              <div className="w-full max-w-3xl">
                <FormRenderer form={form} note="Preview: answers you type here are not saved." />
              </div>
            ) : (
              <div className="h-[780px] w-[390px] overflow-y-auto rounded-[2.5rem] border-[10px] border-slate-800 bg-slate-50 p-3 shadow-2xl">
                <FormRenderer form={form} note="Preview: answers you type here are not saved." />
              </div>
            )}
          </div>
        </div>
      ) : (
        <DragDropContext onDragEnd={onDragEnd}>
          <div className="flex min-h-0 flex-1">
            <Palette onAdd={(t) => addField(t)} />

            {/* Canvas */}
            <main className="min-w-0 flex-1 overflow-y-auto" onClick={(e) => e.target === e.currentTarget && setSelectedId(null)}>
              <div className="mx-auto max-w-3xl px-6 py-8">
                <div className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="h-2 bg-gradient-to-r from-blue-600 to-indigo-500" />
                  <div className="space-y-2 p-6">
                    <input
                      value={form.title}
                      onChange={(e) => history.set((f) => ({ ...f, title: e.target.value }), 'title')}
                      placeholder="Untitled form"
                      aria-label="Form title"
                      className={`w-full border-0 border-b-2 bg-transparent px-0 pb-1 text-2xl font-semibold placeholder:text-slate-300 focus:ring-0 ${
                        attempted && !form.title.trim() ? 'border-amber-400' : 'border-transparent focus:border-blue-500'
                      }`}
                    />
                    <textarea
                      value={form.description}
                      onChange={(e) => history.set((f) => ({ ...f, description: e.target.value }), 'description')}
                      placeholder="Add a description to help people fill in the form (optional)"
                      aria-label="Form description"
                      rows={2}
                      className="w-full resize-none border-0 border-b border-transparent bg-transparent px-0 text-sm text-slate-600 placeholder:text-slate-400 focus:border-blue-500 focus:ring-0"
                    />
                  </div>
                </div>

                <Droppable droppableId="canvas" type="SECTION">
                  {(canvas) => (
                    <div ref={canvas.innerRef} {...canvas.droppableProps}>
                      {form.sections.map((section, si) => {
                        const isCollapsed = collapsed.has(section.id);
                        return (
                          <Draggable key={section.id} draggableId={`section:${section.id}`} index={si}>
                            {(sp, ss) => (
                              <div
                                ref={sp.innerRef}
                                {...sp.draggableProps}
                                id={`section-${section.id}`}
                                className={`mb-6 rounded-2xl border bg-slate-100/70 ${ss.isDragging ? 'border-blue-300 shadow-2xl' : 'border-slate-200'}`}
                              >
                                <div className="flex items-center gap-2 px-3 py-2.5">
                                  <span {...sp.dragHandleProps} aria-label="Reorder section" className="cursor-grab p-1 text-slate-400 hover:text-slate-600">
                                    <MdDragIndicator size={18} />
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => toggleCollapse(section.id)}
                                    aria-label={isCollapsed ? 'Expand section' : 'Collapse section'}
                                    className="rounded p-1 text-slate-500 hover:bg-slate-200"
                                  >
                                    {isCollapsed ? <FiChevronRight size={16} /> : <FiChevronDown size={16} />}
                                  </button>
                                  <span className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-slate-500 shadow-sm">
                                    {si + 1}/{form.sections.length}
                                  </span>
                                  <input
                                    value={section.title}
                                    onChange={(e) =>
                                      setSections(
                                        (all) => all.map((s) => (s.id === section.id ? { ...s, title: e.target.value } : s)),
                                        `section-title:${section.id}`
                                      )
                                    }
                                    aria-label="Section title"
                                    className="min-w-0 flex-1 rounded-md border-0 bg-transparent px-2 py-1 font-semibold text-slate-800 hover:bg-white focus:bg-white focus:ring-2 focus:ring-blue-500/30"
                                  />
                                  <span className="text-xs text-slate-500">
                                    {section.fields.length} field{section.fields.length === 1 ? '' : 's'}
                                  </span>
                                  <button
                                    type="button"
                                    title="Duplicate section"
                                    aria-label="Duplicate section"
                                    onClick={() => {
                                      const copy = duplicateSection(section);
                                      setSections((all) => {
                                        const next = [...all];
                                        next.splice(si + 1, 0, copy);
                                        return next;
                                      });
                                    }}
                                    className="rounded-md p-1.5 text-slate-500 hover:bg-white hover:text-slate-800"
                                  >
                                    <FiCopy size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    title="Delete section"
                                    aria-label="Delete section"
                                    onClick={() => deleteSection(section)}
                                    className="rounded-md p-1.5 text-slate-500 hover:bg-white hover:text-red-600"
                                  >
                                    <FiTrash2 size={14} />
                                  </button>
                                </div>

                                <Droppable droppableId={`section:${section.id}`} type="FIELD">
                                  {(fp, fs) => (
                                    <div
                                      ref={fp.innerRef}
                                      {...fp.droppableProps}
                                      className={`rounded-b-2xl px-3 pb-3 transition-colors ${fs.isDraggingOver ? 'bg-blue-50/80' : ''}`}
                                    >
                                      {isCollapsed ? (
                                        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-3 text-center text-xs text-slate-500">
                                          {section.fields.length} hidden field{section.fields.length === 1 ? '' : 's'}. Drop here to add at the end.
                                        </p>
                                      ) : (
                                        <>
                                          {section.fields.map((field, fi) => (
                                            <Draggable key={field.id} draggableId={field.id} index={fi}>
                                              {(p, snap) => (
                                                <FieldCard
                                                  field={field}
                                                  provided={p}
                                                  snapshot={snap}
                                                  selected={field.id === selectedId}
                                                  hasIssue={attempted && issueFields.has(field.id)}
                                                  onSelect={() => setSelectedId(field.id)}
                                                  onDuplicate={() => duplicate(field.id)}
                                                  onDelete={() => deleteField(field.id)}
                                                />
                                              )}
                                            </Draggable>
                                          ))}
                                          {section.fields.length === 0 && !fs.isDraggingOver && (
                                            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white/60 px-4 py-10 text-center">
                                              <FiLayers className="mb-2 text-slate-400" size={22} />
                                              <p className="text-sm font-medium text-slate-600">Drop fields here</p>
                                              <p className="text-xs text-slate-400">or click a field in the left panel</p>
                                            </div>
                                          )}
                                        </>
                                      )}
                                      {fp.placeholder}
                                    </div>
                                  )}
                                </Droppable>
                              </div>
                            )}
                          </Draggable>
                        );
                      })}
                      {canvas.placeholder}
                    </div>
                  )}
                </Droppable>

                <button
                  type="button"
                  onClick={addSection}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-4 text-sm font-medium text-slate-500 transition hover:border-blue-400 hover:bg-white hover:text-blue-600"
                >
                  <FiPlus size={16} /> Add section
                </button>
              </div>
            </main>

            <aside className="w-80 shrink-0 border-l border-slate-200 bg-white">
              {selected ? (
                <FieldInspector
                  key={selected.field.id}
                  field={selected.field}
                  update={(updater, key) => updateField(selected.field.id, updater, key)}
                  onChangeType={(t) => changeType(selected.field.id, t)}
                  onDuplicate={() => duplicate(selected.field.id)}
                  onDelete={() => deleteField(selected.field.id)}
                  onClose={() => setSelectedId(null)}
                />
              ) : (
                <Overview form={form} />
              )}
            </aside>
          </div>
        </DragDropContext>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-6 right-6 z-[60] flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-xl ${
            toast.tone === 'success' ? 'bg-slate-900' : 'bg-red-600'
          }`}
        >
          {toast.tone === 'success' ? <FiCheck size={16} /> : <FiAlertTriangle size={16} />}
          {toast.message}
        </div>
      )}
    </div>
  );
}
