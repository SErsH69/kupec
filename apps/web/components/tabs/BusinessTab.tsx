'use client';

import { useMemo, useState } from 'react';
import { businessConfigs, businessList, money, nf, type BusinessRow } from '@kupec/core';
import { Badge, Card, DataTable, type Column } from '../ui';

type GroupFilter = 'all' | 'business' | 'property';
type SortKey = 'gos' | 'weight';

const SORTS: { key: SortKey; label: string; dir: 1 | -1 }[] = [
  { key: 'gos', label: 'Цена', dir: 1 },
  { key: 'weight', label: 'Склад', dir: -1 },
];

export function BusinessTab() {
  const all = useMemo(() => businessList(), []);
  const kinds = useMemo(() => businessConfigs(), []);
  const [group, setGroup] = useState<GroupFilter>('all');
  const [kind, setKind] = useState<string>('');
  const [budget, setBudget] = useState('');
  const [sort, setSort] = useState<SortKey>('gos');
  const cap = Number(budget) || Infinity;

  // Виды, подходящие под выбранную группу (для чипсов).
  const kindChips = useMemo(
    () => kinds.filter((c) => group === 'all' || c.group === group),
    [kinds, group],
  );

  const data = useMemo(() => {
    const s = SORTS.find((x) => x.key === sort)!;
    return all
      .filter(
        (r) =>
          (group === 'all' || r.group === group) && (!kind || r.kind === kind) && r.gos <= cap,
      )
      .sort((a, b) => ((sort === 'gos' ? a.gos - b.gos : a.weight - b.weight) * s.dir) || a.gos - b.gos);
  }, [all, group, kind, cap, sort]);

  const columns: Column<BusinessRow>[] = [
    {
      key: 'obj',
      header: 'Объект',
      sortVal: (r) => r.gos,
      render: (r) => (
        <span className="flex items-center gap-2">
          <span className="font-medium">
            {r.label} #{r.number}
          </span>
          {r.group === 'property' && <Badge tone="accent">офис/склад</Badge>}
        </span>
      ),
    },
    { key: 'gos', header: 'Гос-цена', align: 'right', sortVal: (r) => r.gos, render: (r) => money(r.gos) },
    {
      key: 'rent',
      header: '$/день',
      align: 'right',
      sortVal: (r) => r.rent,
      render: (r) => (r.rent > 0 ? <span className="text-muted">{money(r.rent)}</span> : <span className="text-muted">—</span>),
    },
    {
      key: 'weight',
      header: 'Склад',
      align: 'right',
      sortVal: (r) => r.weight,
      render: (r) =>
        r.weight > 0 ? <span className="font-semibold text-green">{nf(r.weight)} кг</span> : <span className="text-muted">—</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Card className="border-amber/30 bg-amber/5 p-3 text-xs leading-relaxed text-muted">
        Справочник бизнесов и офисов/складов: <b className="text-txt">гос-цена</b> (покупка у государства),{' '}
        <b className="text-txt">$/день</b> (содержание, у офисов/складов) и <b className="text-txt">склад</b> (вместимость
        в кг — только у складов). <b className="text-txt">Окупаемости тут нет</b>: дохода бизнесов ни в API, ни на вики
        нет — это сравнение «что сколько стоит и что даёт», а не ROI. Склад даёт{' '}
        <b className="text-txt">16 т</b> за $15.2M (или аренда $38k/день).
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg bg-bg p-0.5">
          {(
            [
              { k: 'all', l: 'Все' },
              { k: 'business', l: '🏪 Бизнесы' },
              { k: 'property', l: '🏢 Офисы/склады' },
            ] as const
          ).map((t) => (
            <button
              key={t.k}
              onClick={() => {
                setGroup(t.k);
                setKind('');
              }}
              className={`rounded-md px-3 py-1.5 text-sm transition ${
                group === t.k ? 'bg-surface-2 font-semibold text-txt shadow-sm' : 'text-muted hover:text-txt'
              }`}
            >
              {t.l}
            </button>
          ))}
        </div>

        <div className="flex items-center rounded-lg border border-line bg-surface pl-2 focus-within:border-accent">
          <span className="text-xs text-muted">бюджет $</span>
          <input
            type="number"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            placeholder="любой"
            className="w-28 bg-transparent px-1.5 py-1 text-right text-xs tabular-nums outline-none placeholder:text-muted/50"
          />
        </div>
        <span className="text-sm text-muted">{data.length} объектов</span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          onClick={() => setKind('')}
          className={`rounded-full px-3 py-1 text-xs transition ${
            !kind ? 'bg-accent/15 font-semibold text-accent-2' : 'border border-line text-muted hover:bg-surface-2 hover:text-txt'
          }`}
        >
          Все виды
        </button>
        {kindChips.map((c) => (
          <button
            key={c.slug}
            onClick={() => setKind((v) => (v === c.slug ? '' : c.slug))}
            className={`rounded-full px-3 py-1 text-xs transition ${
              kind === c.slug ? 'bg-accent/15 font-semibold text-accent-2' : 'border border-line text-muted hover:bg-surface-2 hover:text-txt'
            }`}
          >
            {c.label} <span className="opacity-60">{c.count}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted">сортировать:</span>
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

      <Card>
        <DataTable
          key={`${sort}-${group}-${kind}`}
          columns={columns}
          data={data}
          defaultSort={{ key: sort, dir: SORTS.find((s) => s.key === sort)!.dir }}
          rowKey={(r) => `${r.kind}:${r.number}`}
          empty="Ничего не подходит под фильтр."
        />
      </Card>
    </div>
  );
}
