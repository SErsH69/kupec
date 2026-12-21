'use client';

import { useEffect, useMemo, useState } from 'react';
import { money, type MarketRow, type Mover } from '@kupec/core';
import { useStore } from '../../lib/store';
import { useAuth } from '../../lib/auth';
import { Card } from '../ui';

function nameMap(rows: MarketRow[]): Record<string, string> {
  const m: Record<string, string> = {};
  for (const r of rows) m[`${r._path ?? ''}:${r.id}`] = r.name;
  return m;
}

function MoverList({ title, movers, names }: { title: string; movers: Mover[]; names: Record<string, string> }) {
  return (
    <Card className="p-4">
      <h3 className="mb-3 text-sm font-semibold text-muted">{title}</h3>
      {movers.length === 0 ? (
        <div className="text-sm text-muted">Пусто</div>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {movers.map((m) => {
            const up = m.pct > 0;
            return (
              <li key={m.key} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">{names[m.key] ?? m.key}</span>
                <span className="flex items-center gap-2 tabular-nums">
                  <span className="text-muted">
                    {money(m.prev)} → {money(m.cur)}
                  </span>
                  <span className={`w-14 text-right font-semibold ${up ? 'text-green' : 'text-red'}`}>
                    {up ? '▲' : '▼'}
                    {Math.abs(m.pct).toFixed(0)}%
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export function MoversTab() {
  const { rows, server } = useStore();
  const { api } = useAuth();
  const names = useMemo(() => nameMap(rows), [rows]);
  const [data, setData] = useState<{ up: Mover[]; down: Mover[] } | null>(null);
  const [loading, setLoading] = useState(true);

  // Движения считаются на сервере из накопленной истории цен (market_snapshots).
  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .getMovers(server)
      .then((d) => alive && setData(d))
      .catch(() => alive && setData({ up: [], down: [] }))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [api, server]);

  if (loading) return <Card className="p-8 text-center text-sm text-muted">Загрузка движений…</Card>;

  const { up = [], down = [] } = data ?? {};
  if (up.length === 0 && down.length === 0) {
    return (
      <Card className="p-8 text-center text-sm text-muted">
        Пока мало истории для движений. Цены копятся на сервере при каждом обновлении («С сервера») —
        загляни позже, когда наберётся несколько снимков.
      </Card>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <MoverList title="📈 Подорожало" movers={up} names={names} />
      <MoverList title="📉 Подешевело" movers={down} names={names} />
    </div>
  );
}
