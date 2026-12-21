'use client';

import { useMemo, useState } from 'react';
import {
  computeRobbery,
  money,
  RARITY_LABEL,
  RARITY_ORDER,
  type Rarity,
  type RobberyRow,
} from '@kupec/core';
import { Badge, Card, DataTable, type Column } from '../ui';

const RARITY_TONE: Record<Rarity, 'default' | 'green' | 'accent' | 'amber' | 'red'> = {
  Common: 'default',
  Uncommon: 'green',
  Rare: 'accent',
  Epic: 'amber',
  Legendary: 'red',
};

const RARITIES: Rarity[] = ['Legendary', 'Epic', 'Rare', 'Uncommon', 'Common'];

const columns: Column<RobberyRow>[] = [
  { key: 'name', header: 'Предмет', sortVal: (r) => r.name, render: (r) => r.name },
  {
    key: 'rarity',
    header: 'Редкость',
    sortVal: (r) => RARITY_ORDER[r.rarity],
    render: (r) => <Badge tone={RARITY_TONE[r.rarity]}>{RARITY_LABEL[r.rarity]}</Badge>,
  },
  { key: 'weight', header: 'Вес', align: 'right', sortVal: (r) => r.weight, render: (r) => `${r.weight} кг` },
  { key: 'price', header: 'Цена', align: 'right', sortVal: (r) => r.price, render: (r) => money(r.price) },
  {
    key: 'perKg',
    header: '$/кг',
    align: 'right',
    sortVal: (r) => r.perKg,
    render: (r) => <span className="font-semibold text-green">{money(Math.round(r.perKg))}</span>,
  },
];

export function RobberyTab() {
  const [premium, setPremium] = useState(false);
  const [q, setQ] = useState('');
  const [rar, setRar] = useState<Rarity | '*'>('*');

  const rows = useMemo(() => computeRobbery(premium), [premium]);
  const data = useMemo(() => {
    const ql = q.toLowerCase().trim();
    return rows.filter((r) => (rar === '*' || r.rarity === rar) && (!ql || r.name.toLowerCase().includes(ql)));
  }, [rows, q, rar]);

  return (
    <div className="flex flex-col gap-4">
      <Card className="border-accent/30 bg-accent/5 p-3 text-xs leading-relaxed text-muted">
        Лут из ограбления домов и его цена скупки. Переносить можно ограниченный вес, поэтому главная
        метрика — <b className="text-green">$/кг</b> (плотность ценности): по ней список и
        отсортирован — что брать в первую очередь. Цены фиксированные (снимок Fletcher Wiki), не
        рыночные. <b className="text-txt">Premium</b> (100 дней) даёт +25% к скупке. Есть ещё бонус за
        время 09:00–01:00 — его множитель в данных не приведён, так что в расчёт не берём.
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Поиск предмета…"
          className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm outline-none focus:border-accent"
        />
        <button
          onClick={() => setRar('*')}
          className={`rounded-lg px-3 py-1.5 text-sm transition ${
            rar === '*' ? 'bg-accent/15 font-semibold text-accent-2' : 'border border-line text-muted hover:bg-surface-2 hover:text-txt'
          }`}
        >
          Все
        </button>
        {RARITIES.map((r) => (
          <button
            key={r}
            onClick={() => setRar(r)}
            className={`rounded-lg px-3 py-1.5 text-sm transition ${
              rar === r ? 'bg-accent/15 font-semibold text-accent-2' : 'border border-line text-muted hover:bg-surface-2 hover:text-txt'
            }`}
          >
            {RARITY_LABEL[r]}
          </button>
        ))}
        <button
          onClick={() => setPremium((v) => !v)}
          className={`rounded-lg px-3 py-1.5 text-sm transition ${
            premium ? 'bg-green/15 font-semibold text-green' : 'border border-line text-muted hover:bg-surface-2 hover:text-txt'
          }`}
        >
          ⭐ Premium +25%
        </button>
        <span className="text-sm text-muted">{data.length} предметов</span>
      </div>

      <Card>
        <DataTable columns={columns} data={data} defaultSort={{ key: 'perKg', dir: -1 }} rowKey={(r) => String(r.id)} />
      </Card>
    </div>
  );
}
