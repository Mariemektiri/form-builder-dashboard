import type { IconType } from 'react-icons';
import {
  FiAlignLeft,
  FiCalendar,
  FiCheckSquare,
  FiChevronDown,
  FiClock,
  FiDisc,
  FiGitBranch,
  FiHash,
  FiMail,
  FiPhone,
  FiToggleRight,
  FiType,
} from 'react-icons/fi';
import type { BuilderField, FieldType } from './types';

export type FieldGroup = 'Text' | 'Date & time' | 'Choice' | 'Logic';

interface FieldDef {
  name: string;
  description: string;
  icon: IconType;
  group: FieldGroup;
  defaultLabel: string;
  defaults: () => Partial<BuilderField>;
}

const threeOptions = () => ({ options: ['Option 1', 'Option 2', 'Option 3'] });

export const FIELD_DEFS: Record<FieldType, FieldDef> = {
  text: {
    name: 'Short answer',
    description: 'Single line of text',
    icon: FiType,
    group: 'Text',
    defaultLabel: 'Short answer question',
    defaults: () => ({}),
  },
  textarea: {
    name: 'Paragraph',
    description: 'Long, multi-line answer',
    icon: FiAlignLeft,
    group: 'Text',
    defaultLabel: 'Paragraph question',
    defaults: () => ({}),
  },
  email: {
    name: 'Email',
    description: 'Validated email address',
    icon: FiMail,
    group: 'Text',
    defaultLabel: 'Email address',
    defaults: () => ({}),
  },
  phone: {
    name: 'Phone',
    description: 'Phone number',
    icon: FiPhone,
    group: 'Text',
    defaultLabel: 'Phone number',
    defaults: () => ({}),
  },
  number: {
    name: 'Number',
    description: 'Numeric value',
    icon: FiHash,
    group: 'Text',
    defaultLabel: 'Number',
    defaults: () => ({}),
  },
  date: {
    name: 'Date',
    description: 'Calendar date',
    icon: FiCalendar,
    group: 'Date & time',
    defaultLabel: 'Date',
    defaults: () => ({}),
  },
  time: {
    name: 'Date & time',
    description: 'Date with a time',
    icon: FiClock,
    group: 'Date & time',
    defaultLabel: 'Date and time',
    defaults: () => ({}),
  },
  radio: {
    name: 'Single choice',
    description: 'Pick exactly one option',
    icon: FiDisc,
    group: 'Choice',
    defaultLabel: 'Single choice question',
    defaults: () => ({ ...threeOptions(), showOtherOption: false }),
  },
  checkbox: {
    name: 'Multiple choice',
    description: 'Tick any number of options',
    icon: FiCheckSquare,
    group: 'Choice',
    defaultLabel: 'Multiple choice question',
    defaults: () => ({ ...threeOptions(), showOtherOption: false }),
  },
  select: {
    name: 'Dropdown',
    description: 'Compact list, optional follow-ups',
    icon: FiChevronDown,
    group: 'Choice',
    defaultLabel: 'Dropdown question',
    defaults: () => ({ ...threeOptions(), conditionalOptions: [] }),
  },
  yes_no: {
    name: 'Yes / No',
    description: 'Asks for details on “Yes”',
    icon: FiToggleRight,
    group: 'Logic',
    defaultLabel: 'Yes / No question',
    defaults: () => ({
      conditionalOptions: [
        {
          option: 'Yes',
          inputs: [{ label: 'Please give details' }],
          radioQuestion: 'Veuillez préciser :',
          radioOptions: ['Yes', 'No'],
        },
      ],
    }),
  },
  'question-group': {
    name: 'Conditional group',
    description: 'Oui/Non, then options with details',
    icon: FiGitBranch,
    group: 'Logic',
    defaultLabel: 'Conditional question',
    defaults: () => ({
      conditionalOptions: [
        { option: 'Option 1', inputs: [{ label: 'Details' }], radioQuestion: '', radioOptions: [] },
        { option: 'Option 2', inputs: [{ label: 'Details' }], radioQuestion: '', radioOptions: [] },
      ],
    }),
  },
};

export const FIELD_GROUPS: FieldGroup[] = ['Text', 'Date & time', 'Choice', 'Logic'];

export const FIELD_TYPES = Object.keys(FIELD_DEFS) as FieldType[];

/** Types interchangeables via « Change type » : les données compatibles sont conservées. */
export const TEXT_TYPES: FieldType[] = ['text', 'textarea', 'email', 'phone', 'number'];
export const CHOICE_TYPES: FieldType[] = ['radio', 'checkbox', 'select'];
export const DATE_TYPES: FieldType[] = ['date', 'time'];

export function compatibleTypes(type: FieldType): FieldType[] {
  for (const family of [TEXT_TYPES, CHOICE_TYPES, DATE_TYPES]) {
    if (family.includes(type)) return family;
  }
  return [type];
}

export const hasOptions = (type: FieldType) => CHOICE_TYPES.includes(type);

const BY_LENGTH = [...FIELD_TYPES].sort((a, b) => b.length - a.length);

/** Type d'un champ venant de l'API : colonne `type`, sinon préfixe de field_id. */
export function detectFieldType(fieldId: string, type?: string | null): FieldType | null {
  if (type && (FIELD_TYPES as string[]).includes(type)) return type as FieldType;
  return BY_LENGTH.find((t) => fieldId === t || fieldId.startsWith(`${t}-`)) ?? null;
}
