import test from 'node:test';
import assert from 'node:assert/strict';
import { detectFieldType, validateFormPayload } from '../utils/forms.js';

test('detectFieldType : la colonne type valide est prioritaire', () => {
  assert.equal(detectFieldType('text-1', 'email'), 'email');
});

test('detectFieldType : déduit le type du préfixe, sans confondre text et textarea', () => {
  assert.equal(detectFieldType('textarea-171', null), 'textarea');
  assert.equal(detectFieldType('text-171', undefined), 'text');
  assert.equal(detectFieldType('question-group-171', null), 'question-group');
  assert.equal(detectFieldType('yes_no-171', null), 'yes_no');
});

test('detectFieldType : id inconnu ou numérique → null', () => {
  assert.equal(detectFieldType('button-1', null), null);
  assert.equal(detectFieldType(42, null), null);
  assert.equal(detectFieldType('texte-1', null), null);
});

const valid = () => ({
  title: 'Onboarding',
  description: '',
  sections: [{ id: 's1', title: 'Infos', fields: [{ id: 'text-1', type: 'text', label: 'Nom', required: true }] }],
});

test('validateFormPayload : un formulaire valide ne renvoie aucune erreur', () => {
  assert.deepEqual(validateFormPayload(valid()), []);
});

test('validateFormPayload : titre obligatoire', () => {
  const body = { ...valid(), title: '   ' };
  assert.deepEqual(validateFormPayload(body), ['Title is required']);
});

test('validateFormPayload : libellé vide et type inconnu signalés', () => {
  const body = valid();
  body.sections[0].fields.push({ id: 'radio-2', label: '' }, { id: 'button-3', label: 'x' });
  const errors = validateFormPayload(body);
  assert.ok(errors.some((e) => e.includes('field 2: label is required')));
  assert.ok(errors.some((e) => e.includes('field 3: unknown field type')));
});

test('validateFormPayload : textes trop longs pour la base refusés', () => {
  const body = valid();
  body.sections[0].fields[0].options = ['x'.repeat(256)];
  assert.ok(validateFormPayload(body).some((e) => e.includes('option is too long')));
});

test('validateFormPayload : corps invalide', () => {
  assert.deepEqual(validateFormPayload(null), ['Invalid payload']);
  assert.ok(validateFormPayload({ title: 'x', sections: 'nope' }).includes('sections must be an array'));
});
