import { CHOICE_TYPES, FIELD_DEFS, detectFieldType, hasOptions } from './fieldTypes';
import type {
  ApiForm,
  BuilderField,
  BuilderForm,
  BuilderSection,
  ConditionalOption,
  FieldType,
  ValidationIssue,
} from './types';

export const createId = (prefix: string) =>
  `${prefix}-${Date.now()}${Math.random().toString(36).slice(2, 6)}`;

export function createField(type: FieldType): BuilderField {
  const def = FIELD_DEFS[type];
  return { id: createId(type), type, label: def.defaultLabel, required: false, ...def.defaults() };
}

export function createSection(index: number): BuilderSection {
  return { id: createId('section'), title: `Section ${index + 1}`, fields: [] };
}

// Id fixe pour la première section : le rendu serveur et le rendu navigateur doivent être identiques.
export const emptyForm = (): BuilderForm => ({
  title: '',
  description: '',
  sections: [{ id: 'section-start', title: 'Section 1', fields: [] }],
});

const cloneConds = (conds?: ConditionalOption[]) =>
  conds?.map((c) => ({
    ...c,
    inputs: c.inputs.map((i) => ({ ...i })),
    radioOptions: c.radioOptions ? [...c.radioOptions] : [],
  }));

/** Copie sans dbId : le duplicata sera un nouveau champ en base. */
export function duplicateField(field: BuilderField): BuilderField {
  return {
    ...field,
    id: createId(field.type),
    dbId: undefined,
    label: `${field.label} (copy)`,
    options: field.options ? [...field.options] : undefined,
    conditionalOptions: cloneConds(field.conditionalOptions),
  };
}

export function duplicateSection(section: BuilderSection): BuilderSection {
  return {
    id: createId('section'),
    title: `${section.title} (copy)`,
    fields: section.fields.map((f) => ({ ...duplicateField(f), label: f.label })),
  };
}

/**
 * Change le type d'un champ en gardant ce qui est compatible. Le dbId est conservé :
 * les réponses déjà reçues restent rattachées au champ.
 */
export function changeFieldType(field: BuilderField, type: FieldType): BuilderField {
  const fresh = createField(type);
  const keepOptions = hasOptions(field.type) && hasOptions(type);
  return {
    ...fresh,
    dbId: field.dbId,
    label: field.label,
    required: field.required,
    options: keepOptions ? field.options : fresh.options,
    showOtherOption: type === 'select' ? false : keepOptions ? field.showOtherOption : fresh.showOtherOption,
    conditionalOptions: type === 'select' && field.type === 'select' ? field.conditionalOptions : fresh.conditionalOptions,
  };
}

// ---------- Conversion API <-> builder ----------

export function fromApi(form: ApiForm): BuilderForm {
  return {
    title: form.title ?? '',
    description: form.description ?? '',
    sections: form.sections.map((s) => ({
      id: s.section_id || `section-${s.id}`,
      dbId: s.id,
      title: s.title,
      fields: s.fields.map((f) => {
        const detected = detectFieldType(f.field_id, f.type);
        const type: FieldType = detected ?? 'text';
        return {
          // Un field_id sans préfixe reconnu (abîmé par l'ancien éditeur) est réparé ici.
          id: detected ? f.field_id : createId('text'),
          dbId: f.id,
          type,
          label: f.label ?? '',
          required: Boolean(f.required),
          showOtherOption: Boolean(f.showOtherOption),
          options: f.options ?? [],
          conditionalOptions: (f.conditionalOptions ?? []).map((c) => ({
            option: c.option ?? '',
            inputs: (c.inputs ?? []).map((i) => ({ label: i.label ?? '' })),
            radioQuestion: c.radioQuestion ?? '',
            radioOptions: c.radioOptions ?? [],
          })),
        };
      }),
    })),
  };
}

const clean = (s: string) => s.trim();

function cleanConds(field: BuilderField): ConditionalOption[] {
  const conds = field.conditionalOptions ?? [];
  const normalized = conds.map((c) => ({
    option: clean(c.option),
    inputs: c.inputs.filter((i) => clean(i.label)).map((i) => ({ label: clean(i.label) })),
    radioQuestion: clean(c.radioQuestion ?? ''),
    radioOptions: (c.radioOptions ?? []).map(clean).filter(Boolean),
  }));
  if (field.type === 'select') {
    // Seules les options existantes ayant au moins une question de suivi sont gardées.
    const options = new Set((field.options ?? []).map(clean));
    return normalized.filter((c) => options.has(c.option) && c.inputs.length > 0);
  }
  if (field.type === 'question-group') return normalized.filter((c) => c.option);
  return normalized;
}

export function toApi(form: BuilderForm) {
  return {
    title: form.title.trim(),
    description: form.description.trim(),
    sections: form.sections.map((s, i) => ({
      id: s.id,
      dbId: s.dbId,
      title: s.title.trim() || `Section ${i + 1}`,
      fields: s.fields.map((f) => ({
        id: f.id,
        dbId: f.dbId,
        type: f.type,
        label: f.label.trim(),
        required: f.required,
        showOtherOption: CHOICE_TYPES.includes(f.type) && f.type !== 'select' ? Boolean(f.showOtherOption) : false,
        options: hasOptions(f.type) ? (f.options ?? []).map(clean).filter(Boolean) : [],
        conditionalOptions: ['select', 'yes_no', 'question-group'].includes(f.type) ? cleanConds(f) : [],
      })),
    })),
  };
}

// ---------- Validation ----------

export function validateForm(form: BuilderForm): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!form.title.trim()) issues.push({ message: 'The form needs a title.' });

  const fieldCount = form.sections.reduce((n, s) => n + s.fields.length, 0);
  if (fieldCount === 0) issues.push({ message: 'Add at least one field.' });

  form.sections.forEach((section) => {
    section.fields.forEach((field) => {
      const at = { sectionId: section.id, fieldId: field.id };
      const name = field.label.trim() || FIELD_DEFS[field.type].name;

      if (!field.label.trim()) issues.push({ ...at, message: `A ${FIELD_DEFS[field.type].name} field has no question text.` });

      if (hasOptions(field.type)) {
        const options = (field.options ?? []).map(clean).filter(Boolean);
        if (options.length === 0) issues.push({ ...at, message: `“${name}” needs at least one option.` });
        if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) {
          issues.push({ ...at, message: `“${name}” has duplicate options.` });
        }
      }

      if (field.type === 'question-group') {
        const options = (field.conditionalOptions ?? []).filter((c) => clean(c.option));
        if (options.length === 0) issues.push({ ...at, message: `“${name}” needs at least one option.` });
      }
    });
  });

  return issues;
}

export function countFields(form: BuilderForm) {
  let fields = 0;
  let required = 0;
  for (const s of form.sections) {
    fields += s.fields.length;
    required += s.fields.filter((f) => f.required).length;
  }
  return { sections: form.sections.length, fields, required };
}

export function reorder<T>(list: T[], from: number, to: number): T[] {
  const result = [...list];
  const [moved] = result.splice(from, 1);
  result.splice(to, 0, moved);
  return result;
}
