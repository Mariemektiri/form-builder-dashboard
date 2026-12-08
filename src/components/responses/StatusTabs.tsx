'use client';

export const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'needs_correction', label: 'Needs correction' },
  { key: 'rejected', label: 'Rejected' },
] as const;

export type StatusFilter = (typeof STATUS_FILTERS)[number]['key'];

// Compte les éléments par statut (clé "all" = total).
export function countByStatus(items: { status: string | null }[]): Record<string, number> {
  const c: Record<string, number> = { all: items.length };
  for (const { status } of items) c[status ?? 'pending'] = (c[status ?? 'pending'] ?? 0) + 1;
  return c;
}

export const matchesStatus = (filter: StatusFilter, status: string | null) =>
  filter === 'all' || (status ?? 'pending') === filter;

export function StatusTabs({
  value,
  onChange,
  counts,
}: Readonly<{ value: StatusFilter; onChange: (v: StatusFilter) => void; counts: Record<string, number> }>) {
  return (
    <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
      {STATUS_FILTERS.map((f) => (
        <button
          key={f.key}
          type="button"
          role="tab"
          aria-selected={value === f.key}
          onClick={() => onChange(f.key)}
          className={`rounded-full px-3 py-1 text-sm font-medium transition ${
            value === f.key ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
          }`}
        >
          {f.label} <span className="ml-1 tabular-nums opacity-70">{counts[f.key] ?? 0}</span>
        </button>
      ))}
    </div>
  );
}
