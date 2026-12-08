'use client';

import { useEffect, useState } from 'react';
import type { IconType } from 'react-icons';
import { FiAlertTriangle, FiCheckCircle, FiClock, FiXCircle } from 'react-icons/fi';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '@/lib/api';

type Status = 'pending' | 'approved' | 'needs_correction' | 'rejected';

interface Overview {
  totals: { forms: number; responses: number; clients: number; pending: number };
  byStatus: { status: Status; count: number }[];
  daily: { day: string; count: number }[];
  topForms: { id: number; label: string; count: number }[];
  topClients: { id: number; label: string; count: number }[];
}

// Couleurs de série et de statut (palette validée du skill dataviz).
const SERIES_BLUE = '#257de0';
const STATUS_META: Record<Status, { label: string; color: string; icon: IconType }> = {
  approved: { label: 'Approved', color: '#0aac23', icon: FiCheckCircle },
  pending: { label: 'Pending', color: '#fbb315', icon: FiClock },
  needs_correction: { label: 'Needs correction', color: '#f18a59', icon: FiAlertTriangle },
  rejected: { label: 'Rejected', color: '#dc3c3d', icon: FiXCircle },
};

const RANGES = [7, 30, 90] as const;

const formatDay = (day: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, { ...opts, timeZone: 'UTC' });

export default function AnalyticsPage() {
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setError('');
    apiFetch(`/api/analytics/overview?days=${days}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json: Overview = await res.json();
        if (!cancelled) setData(json);
      })
      .catch(() => {
        if (!cancelled) setError('Unable to load analytics.');
      });
    return () => {
      cancelled = true;
    };
  }, [days]);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return <p className="text-gray-500">Loading analytics…</p>;

  const periodTotal = data.daily.reduce((sum, d) => sum + d.count, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
        <fieldset className="inline-flex rounded-md border border-gray-300 bg-white p-0.5">
          <legend className="sr-only">Time range</legend>
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setDays(r)}
              aria-pressed={days === r}
              className={`px-3 py-1 text-sm rounded ${
                days === r ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              {r} days
            </button>
          ))}
        </fieldset>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Forms" value={data.totals.forms} />
        <StatTile label="Submissions (all time)" value={data.totals.responses} />
        <StatTile label="Clients" value={data.totals.clients} />
        <StatTile label="Pending review" value={data.totals.pending} />
      </div>

      {/* Submissions over time */}
      <section className="rounded-lg bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-semibold text-gray-900">Submissions per day</h2>
          <span className="text-sm text-gray-600">
            {periodTotal} in the last {days} days
          </span>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.daily} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid stroke="#eeeeee" vertical={false} />
              <XAxis
                dataKey="day"
                tickFormatter={(d: string) => formatDay(d, { day: 'numeric', month: 'short' })}
                tick={{ fill: '#666666', fontSize: 12 }}
                axisLine={{ stroke: '#d4d4d4' }}
                tickLine={false}
                minTickGap={24}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#666666', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ stroke: '#999999', strokeWidth: 1 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const point = payload[0].payload as Overview['daily'][number];
                  return (
                    <div className="rounded-md border border-gray-200 bg-white px-3 py-2 text-sm shadow">
                      <div className="text-gray-600">
                        {formatDay(point.day, { weekday: 'short', day: 'numeric', month: 'short' })}
                      </div>
                      <div className="font-semibold text-gray-900">
                        {point.count} submission{point.count === 1 ? '' : 's'}
                      </div>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="count"
                stroke={SERIES_BLUE}
                strokeWidth={2}
                fill={SERIES_BLUE}
                fillOpacity={0.12}
                activeDot={{ r: 4, stroke: '#ffffff', strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-blue-600">Show as table</summary>
          <table className="mt-2 w-full max-w-sm text-left">
            <thead>
              <tr className="text-gray-600">
                <th className="py-1 font-medium">Day</th>
                <th className="py-1 text-right font-medium">Submissions</th>
              </tr>
            </thead>
            <tbody>
              {data.daily.map((d) => (
                <tr key={d.day} className="border-t border-gray-100">
                  <td className="py-1">{formatDay(d.day, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td className="py-1 text-right tabular-nums">{d.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Status breakdown */}
        <section className="rounded-lg bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-semibold text-gray-900">Submissions by status</h2>
          <ul className="space-y-3">
            {data.byStatus.map(({ status, count }) => {
              const meta = STATUS_META[status] ?? { label: status, color: '#999999', icon: FiClock };
              const Icon = meta.icon;
              const pct = data.totals.responses ? Math.round((count / data.totals.responses) * 100) : 0;
              return (
                <li key={status}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="flex items-center gap-1.5 text-gray-800">
                      <Icon aria-hidden style={{ color: meta.color }} />
                      {meta.label}
                    </span>
                    <span className="tabular-nums text-gray-600">
                      {count} · {pct}%
                    </span>
                  </div>
                  <Bar value={count} max={data.totals.responses} color={meta.color} />
                </li>
              );
            })}
          </ul>
        </section>

        <RankedList title="Top forms by submissions" items={data.topForms} empty="No forms yet." />
        <RankedList title="Top clients by submissions" items={data.topClients} empty="No client submissions yet." />
      </div>
    </div>
  );
}

function StatTile({ label, value }: Readonly<{ label: string; value: number }>) {
  return (
    <div className="rounded-lg bg-white p-4 shadow-sm">
      <div className="text-sm text-gray-600">{label}</div>
      <div className="mt-1 text-3xl font-semibold tabular-nums text-gray-900">{value}</div>
    </div>
  );
}

function Bar({ value, max, color }: Readonly<{ value: number; max: number; color: string }>) {
  const width = max > 0 ? Math.max((value / max) * 100, value > 0 ? 1 : 0) : 0;
  return (
    <div className="h-2 w-full rounded bg-gray-100" aria-hidden>
      <div className="h-2 rounded" style={{ width: `${width}%`, backgroundColor: color }} />
    </div>
  );
}

function RankedList({
  title,
  items,
  empty,
}: Readonly<{ title: string; items: Overview['topForms']; empty: string }>) {
  const max = Math.max(0, ...items.map((i) => i.count));
  return (
    <section className="rounded-lg bg-white p-5 shadow-sm">
      <h2 className="mb-4 font-semibold text-gray-900">{title}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-gray-500">{empty}</p>
      ) : (
        <ol className="space-y-3">
          {items.map((item) => (
            <li key={item.id}>
              <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                <span className="truncate text-gray-800" title={item.label}>
                  {item.label}
                </span>
                <span className="tabular-nums text-gray-600">{item.count}</span>
              </div>
              <Bar value={item.count} max={max} color={SERIES_BLUE} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
