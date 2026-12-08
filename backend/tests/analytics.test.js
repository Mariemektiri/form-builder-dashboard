import test from 'node:test';
import assert from 'node:assert/strict';
import { fillDailySeries, normalizeStatusCounts } from '../utils/analytics.js';

test('fillDailySeries complète les jours manquants avec 0', () => {
  const series = fillDailySeries([{ day: '2026-03-01', count: '2' }], '2026-03-03', 3);
  assert.deepEqual(series, [
    { day: '2026-03-01', count: 2 },
    { day: '2026-03-02', count: 0 },
    { day: '2026-03-03', count: 0 },
  ]);
});

test('fillDailySeries traverse les changements de mois et d\'année', () => {
  const series = fillDailySeries([], '2026-01-01', 3);
  assert.deepEqual(series.map((d) => d.day), ['2025-12-30', '2025-12-31', '2026-01-01']);
});

test('normalizeStatusCounts : tous les statuts présents, NULL compté comme pending', () => {
  const result = normalizeStatusCounts([
    { status: 'approved', count: 3 },
    { status: null, count: 1 },
    { status: 'pending', count: '2' },
  ]);
  assert.deepEqual(result, [
    { status: 'pending', count: 3 },
    { status: 'approved', count: 3 },
    { status: 'needs_correction', count: 0 },
    { status: 'rejected', count: 0 },
  ]);
});
