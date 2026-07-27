'use client';

import { useMemo } from 'react';
import { journalAnalytics, money, type KindStat, type Trade } from '@kupec/core';
import { Card } from '../ui';

/** Аналитика журнала: что приносит больше денег, крафт vs перекуп, прибыль по неделям. */
export function JournalAnalytics({ trades }: { trades: Trade[] }) {
  const a = useMemo(() => journalAnalytics(trades), [trades]);

  if (a.byItem.every((i) => i.realized === 0) && a.totalRealized === 0) {
    return (
      <Card className="p-8 text-center text-sm text-muted">
        Пока нечего анализировать — закрой несколько сделок, и здесь появится, что приносит больше денег.
      </Card>
    );
  }

  const topItems = a.byItem.filter((i) => i.realized !== 0).slice(0, 12);
  const maxItem = Math.max(1, ...topItems.map((i) => Math.abs(i.realized)));

  return (
    <div className="flex flex-col gap-4">
      {/* Крафт vs Перекуп */}
      <div className="grid gap-3 sm:grid-cols-2">
        <KindCard title="🔨 Крафт" tone="amber" s={a.craft} />
        <KindCard title="💱 Перекуп" tone="accent" s={a.flip} />
      </div>

      {/* Прибыль по неделям */}
      {a.byWeek.length > 0 && (
        <Card className="p-4">
          <div className="mb-3 text-sm font-semibold">📈 Прибыль по неделям</div>
          <WeekBars data={a.byWeek} />
        </Card>
      )}

      {/* Топ товаров по прибыли */}
      <Card className="p-4">
        <div className="mb-3 text-sm font-semibold">
          🏆 Что приносит больше денег <span className="font-normal text-muted">(по закрытым)</span>
        </div>
        <div className="flex flex-col gap-2">
          {topItems.map((i) => (
            <div key={i.item} className="flex items-center gap-3">
              <div className="w-40 shrink-0 truncate text-sm" title={i.item}>
                {i.item}
              </div>
              <div className="relative h-6 flex-1 overflow-hidden rounded bg-bg">
                <div
                  className={`absolute inset-y-0 left-0 rounded ${i.realized >= 0 ? 'bg-green/25' : 'bg-red/25'}`}
                  style={{ width: `${(Math.abs(i.realized) / maxItem) * 100}%` }}
                />
                <div className="absolute inset-0 flex items-center justify-between px-2 text-xs">
                  <span className="text-muted">
                    {i.count} сд.{i.roi != null ? ` · ROI ${i.roi.toFixed(0)}%` : ''}
                  </span>
                  <span className={`font-semibold tabular-nums ${i.realized >= 0 ? 'text-green' : 'text-red'}`}>
                    {i.realized > 0 ? '+' : ''}
                    {money(i.realized)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function KindCard({ title, tone, s }: { title: string; tone: 'amber' | 'accent'; s: KindStat }) {
  const accent = tone === 'amber' ? 'text-amber' : 'text-accent-2';
  return (
    <Card className="p-4">
      <div className={`text-sm font-semibold ${accent}`}>{title}</div>
      <div className="mt-2 flex items-end justify-between">
        <div>
          <div className="text-[11px] uppercase tracking-wide text-muted">Прибыль</div>
          <div className={`text-2xl font-bold tabular-nums ${s.realized >= 0 ? 'text-green' : 'text-red'}`}>
            {s.realized > 0 ? '+' : ''}
            {money(s.realized)}
          </div>
        </div>
        <div className="text-right text-xs text-muted">
          <div>{s.count} сделок</div>
          <div>ROI {s.roi != null ? `${s.roi.toFixed(0)}%` : '—'}</div>
        </div>
      </div>
    </Card>
  );
}

function WeekBars({ data }: { data: { ts: number; realized: number }[] }) {
  const max = Math.max(1, ...data.map((d) => Math.abs(d.realized)));
  const fmt = (ts: number) => new Date(ts).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
  return (
    <div className="flex items-end gap-2 overflow-x-auto pb-1" style={{ minHeight: 120 }}>
      {data.map((d) => {
        const h = (Math.abs(d.realized) / max) * 90;
        return (
          <div key={d.ts} className="flex w-12 shrink-0 flex-col items-center gap-1">
            <span className={`text-[10px] tabular-nums ${d.realized >= 0 ? 'text-green' : 'text-red'}`}>
              {d.realized >= 0 ? '+' : '−'}
              {shortK(Math.abs(d.realized))}
            </span>
            <div className="flex h-24 w-full items-end">
              <div
                className={`w-full rounded-t ${d.realized >= 0 ? 'bg-green/60' : 'bg-red/60'}`}
                style={{ height: `${Math.max(2, h)}%` }}
              />
            </div>
            <span className="text-[10px] text-muted">{fmt(d.ts)}</span>
          </div>
        );
      })}
    </div>
  );
}

function shortK(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(Math.round(n));
}
