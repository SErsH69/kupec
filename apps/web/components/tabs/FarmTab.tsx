'use client';

import { useMemo, useState } from 'react';
import { computeFarmRoutes, money, type FarmCategory, type FarmRoute } from '@kupec/core';
import { useStore } from '../../lib/store';
import { Badge, Card, DataTable, type Column } from '../ui';

/** Занятия фарма с иконками — выбираешь то, что умеешь/можешь. */
const CATS: { cat: FarmCategory; icon: string }[] = [
  { cat: 'Рыба', icon: '🎣' },
  { cat: 'Мясо/охота', icon: '🏹' },
  { cat: 'Руда', icon: '⛏️' },
  { cat: 'Дерево', icon: '🪓' },
  { cat: 'Урожай', icon: '🌾' },
];

type SortKey = 'best' | 'avg' | 'perDay' | 'turnover';
const SORTS: { key: SortKey; label: string }[] = [
  { key: 'best', label: 'Лучшая цена' },
  { key: 'perDay', label: 'Спрос' },
  { key: 'turnover', label: 'Оборот' },
];

export function FarmTab() {
  const { items } = useStore();
  const all = useMemo(() => computeFarmRoutes(items), [items]);
  const [cat, setCat] = useState<FarmCategory | null>(null);
  const [sort, setSort] = useState<SortKey>('best');

  // Только занятия, по которым есть сырьё.
  const present = useMemo(() => CATS.filter((c) => all.some((r) => r.farmCat === c.cat)), [all]);

  const valOf = (r: FarmRoute) => (sort === 'best' ? r.bestPrice : Number(r[sort]) || 0);
  const data = useMemo(() => {
    const list = cat ? all.filter((r) => r.farmCat === cat) : all;
    return [...list].sort((a, b) => valOf(b) - valOf(a));
  }, [all, cat, sort]);

  const columns: Column<FarmRoute>[] = [
    {
      key: 'name',
      header: 'Сырьё',
      sortVal: (r) => r.name,
      render: (r) => (
        <span className="flex items-center gap-2">
          <span className="truncate">{r.name}</span>
          {!cat && <Badge tone="accent">{r.farmCat}</Badge>}
        </span>
      ),
    },
    { key: 'avg', header: 'Рынок ~', align: 'right', sortVal: (r) => r.avg ?? 0, render: (r) => money(r.avg) },
    {
      key: 'npc',
      header: 'Скупщик',
      align: 'right',
      sortVal: (r) => r.npcBuy ?? 0,
      render: (r) =>
        r.npcBuy == null ? (
          <span className="text-muted">—</span>
        ) : (
          <span className="cursor-help border-b border-dotted border-muted/40" title={r.npcCat ?? ''}>
            {money(r.npcBuy)}
          </span>
        ),
    },
    {
      key: 'best',
      header: 'Сдавать →',
      align: 'right',
      sortVal: (r) => r.bestPrice,
      render: (r) => (
        <span className="flex items-center justify-end gap-2">
          <Badge tone={r.bestVenue === 'npc' ? 'green' : 'default'}>
            {r.bestVenue === 'npc' ? '🏛️ скупщику' : 'на рынок'}
          </Badge>
          <span className="font-semibold tabular-nums">{money(r.bestPrice)}</span>
        </span>
      ),
    },
    {
      key: 'perDay',
      header: 'Спрос/день',
      align: 'right',
      sortVal: (r) => r.perDay ?? 0,
      render: (r) => (r.perDay != null ? r.perDay.toFixed(0) : '—'),
    },
    {
      key: 'turnover',
      header: 'Оборот',
      align: 'right',
      sortVal: (r) => r.turnover ?? 0,
      render: (r) => money(r.turnover),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Card className="border-amber/30 bg-amber/5 p-3 text-xs leading-relaxed text-muted">
        Фарм не требует денег — только время. Выбери занятие, которое тебе доступно, и собирай то,
        что <b className="text-txt">дороже и хорошо продаётся</b>. Колонка <b className="text-txt">«Сдавать
        →»</b> подсказывает, где выгоднее продать штуку — <b className="text-txt">на рынок</b> или{' '}
        <b className="text-txt">скупщику (НПС)</b>: скупщик берёт мгновенно, без ожидания покупателя.
        <b className="text-txt"> Скорости добычи</b> (сколько штук в час) в данных нет — она зависит от
        навыка и снаряжения, поэтому сравнивай по цене и спросу.
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setCat(null)}
          className={`rounded-lg px-3 py-1.5 text-sm transition ${
            cat === null ? 'bg-accent/15 font-semibold text-txt' : 'border border-line text-muted hover:bg-surface-2 hover:text-txt'
          }`}
        >
          Все
        </button>
        {present.map((c) => (
          <button
            key={c.cat}
            onClick={() => setCat(c.cat)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition ${
              cat === c.cat ? 'bg-accent/15 font-semibold text-txt' : 'border border-line text-muted hover:bg-surface-2 hover:text-txt'
            }`}
          >
            <span>{c.icon}</span>
            {c.cat}
          </button>
        ))}

        <div className="ml-auto flex items-center gap-1.5 text-xs text-muted">
          сортировать
          <div className="flex rounded-lg bg-bg p-0.5">
            {SORTS.map((s) => (
              <button
                key={s.key}
                onClick={() => setSort(s.key)}
                className={`rounded-md px-2.5 py-1 text-xs transition ${
                  sort === s.key ? 'bg-surface-2 font-semibold text-txt shadow-sm' : 'text-muted hover:text-txt'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <Card>
        <DataTable
          columns={columns}
          data={data}
          defaultSort={{ key: sort, dir: -1 }}
          rowKey={(r) => String(r.id)}
          empty="Импортируй раздел «Предметы» — появится сырьё для фарма."
        />
      </Card>
    </div>
  );
}
