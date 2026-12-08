import test from 'node:test';
import assert from 'node:assert/strict';
import { formatFieldAnswer, formatDateValue, reportFilename, statusLabel } from '../utils/report.js';

const f = (field_id, extra = {}) => ({ id: 7, field_id, label: 'Question', ...extra });

test('texte simple et champ vide', () => {
  assert.equal(formatFieldAnswer(f('text-1'), { 7: '  Bonjour ' }).value, 'Bonjour');
  assert.equal(formatFieldAnswer(f('text-1'), {}).value, '');
});

test('dates et heures au format français', () => {
  assert.equal(formatDateValue('2025-03-14'), '14/03/2025');
  assert.equal(formatFieldAnswer(f('date-1'), { 7: '2025-03-14' }).value, '14/03/2025');
  assert.equal(formatFieldAnswer(f('time-1'), { 7: { date: '2025-03-14', time: '09:30' } }).value, '14/03/2025 à 09:30');
});

test('cases à cocher avec option Autre', () => {
  const r = formatFieldAnswer(f('checkbox-1'), { 7: ['A', 'B'], '7-other': { checked: true, text: 'C' } });
  assert.equal(r.value, 'A, B, Autre : C');
});

test('liste déroulante avec champs conditionnels', () => {
  const field = f('select-1', {
    conditionalOptions: [
      { option: 'X', inputs: [{ label: 'Rien' }] },
      { option: 'Y', radioQuestion: 'Taille ?', inputs: [{ label: 'Quantité' }] },
    ],
  });
  const r = formatFieldAnswer(field, { 7: 'Y', '7-1-0': '12', '7-radio-1': 'L' });
  assert.equal(r.value, 'Y');
  assert.deepEqual(r.details, [
    { label: 'Quantité', value: '12' },
    { label: 'Taille ?', value: 'L' },
  ]);
});

test('oui/non : précisions seulement si Oui', () => {
  const field = f('yes_no-1', { conditionalOptions: [{ inputs: [{ label: 'Détail' }] }] });
  assert.deepEqual(formatFieldAnswer(field, { 7: 'Yes', '7-0': 'ok' }).details, [{ label: 'Détail', value: 'ok' }]);
  assert.deepEqual(formatFieldAnswer(field, { 7: 'No', '7-0': 'ok' }).details, []);
});

test('groupe de questions', () => {
  const field = f('question-group-1', { conditionalOptions: [{ option: 'Livraison', radioQuestion: 'Mode' }] });
  const r = formatFieldAnswer(field, {
    7: { ouiNon: 'Oui', options: [
      { option: 'Livraison', checked: true, inputs: { Adresse: 'Rue 1' }, radio: 'Express' },
      { option: 'Montage', checked: true, inputs: {}, radio: null },
    ] },
  });
  assert.equal(r.value, 'Oui');
  assert.deepEqual(r.details, [
    { label: 'Livraison — Adresse', value: 'Rue 1' },
    { label: 'Livraison — Mode', value: 'Express' },
    { label: 'Montage', value: 'Sélectionné' },
  ]);
});

test('nom de fichier et statut', () => {
  assert.equal(reportFilename('Bon été / 2025', 'Société "A"', 42), 'Bon_ete_2025_Societe_A_N000042.pdf');
  assert.equal(statusLabel('approved'), 'Approuvé');
  assert.equal(statusLabel('???'), 'En attente');
});
