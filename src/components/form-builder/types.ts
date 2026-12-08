export type FieldType =
  | 'text'
  | 'textarea'
  | 'email'
  | 'phone'
  | 'number'
  | 'date'
  | 'time'
  | 'checkbox'
  | 'radio'
  | 'select'
  | 'yes_no'
  | 'question-group';

export interface FollowUpInput {
  label: string;
}

// Structure partagée avec l'API, le formulaire de saisie et le PDF :
// - yes_no : une entrée (option "Yes") dont les inputs s'affichent si on répond Yes
// - select : une entrée par option ayant des questions de suivi (option = texte de l'option)
// - question-group : une entrée par case à cocher (inputs + sous-question radio facultative)
export interface ConditionalOption {
  option: string;
  inputs: FollowUpInput[];
  radioQuestion?: string;
  radioOptions?: string[];
}

export interface BuilderField {
  /** field_id côté base : "<type>-<suffixe>", le préfixe sert à identifier le type */
  id: string;
  /** id numérique en base, absent tant que le champ n'est pas enregistré */
  dbId?: number;
  type: FieldType;
  label: string;
  required: boolean;
  options?: string[];
  showOtherOption?: boolean;
  conditionalOptions?: ConditionalOption[];
}

export interface BuilderSection {
  id: string;
  dbId?: number;
  title: string;
  fields: BuilderField[];
}

export interface BuilderForm {
  title: string;
  description: string;
  sections: BuilderSection[];
}

export interface ValidationIssue {
  message: string;
  sectionId?: string;
  fieldId?: string;
}

/** Forme renvoyée par GET /api/forms/:id */
export interface ApiForm {
  id: number;
  title: string;
  description: string | null;
  sections: {
    id: number;
    section_id: string;
    title: string;
    fields: {
      id: number;
      field_id: string;
      type: string | null;
      label: string;
      required: boolean | number;
      showOtherOption: boolean | number;
      options?: string[];
      conditionalOptions?: {
        option: string;
        inputs?: { label: string }[];
        radioQuestion?: string | null;
        radioOptions?: string[];
      }[];
    }[];
  }[];
}
