export const RESPONSE_STATUSES = ['pending', 'approved', 'needs_correction', 'rejected'];

// Ajoute un jour à une date "YYYY-MM-DD" (calcul en UTC pour éviter les décalages de fuseau).
function addDays(isoDay, delta) {
  const d = new Date(`${isoDay}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

// Transforme [{ day: 'YYYY-MM-DD', count }] en série continue de `days` jours se terminant à `today`,
// avec 0 pour les jours sans soumission.
export function fillDailySeries(rows, today, days = 30) {
  const counts = new Map(rows.map((r) => [r.day, Number(r.count)]));
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    series.push({ day, count: counts.get(day) ?? 0 });
  }
  return series;
}

// Garantit un compteur (éventuellement 0) pour chaque statut connu, dans un ordre fixe.
// Un statut NULL est compté comme "pending" (valeur par défaut de la colonne).
export function normalizeStatusCounts(rows) {
  const counts = Object.fromEntries(RESPONSE_STATUSES.map((s) => [s, 0]));
  for (const { status, count } of rows) {
    const key = status ?? 'pending';
    counts[key] = (counts[key] ?? 0) + Number(count);
  }
  return Object.entries(counts).map(([status, count]) => ({ status, count }));
}
