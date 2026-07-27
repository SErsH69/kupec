'use client';

import { useMemo, useState } from 'react';
import { money, nf, realtyConfigs, type RealtyConfig } from '@kupec/core';
import { Badge, Card, DataTable, type Column } from '../ui';

type TypeFilter = 'all' | 'house' | 'apartment';

export function RealtyTab() {
  const all = useMemo(() => realtyConfigs(), []);
  const [type, setType] = useState<TypeFilter>('all');
  const [noRoyalty, setNoRoyalty] = useState(false);
  const [budget, setBudget] = useState('');
  const cap = Number(budget) || Infinity;

  const data = useMemo(
    () =>
      all.filter(
        (c) =>
          (type === 'all' || c.type === type) &&
          (!noRoyalty || c.royaltyCoins === 0) &&
          c.gosPrice <= cap,
      ),
    [all, type, noRoyalty, cap],
  );

  const columns: Column<RealtyConfig>[] = [
    {
      key: 'type',
      header: 'Объект',
      sortVal: (c) => c.gosPrice,
      render: (c) => (
        <span className="flex items-center gap-2">
          <span>{c.type === 'house' ? '🏠 Дом' : '🏢 Квартира'}</span>
          <span className="text-xs text-muted">напр. №{c.sampleNum}</span>
          <Badge>{c.count} шт</Badge>
        </span>
      ),
    },
    { key: 'gos', header: 'Гос-цена', align: 'right', sortVal: (c) => c.gosPrice, render: (c) => money(c.gosPrice) },
    {
      key: 'rent',
      header: '$/день',
      align: 'right',
      sortVal: (c) => c.rentPerDay,
      render: (c) => <span className="text-muted">{money(c.rentPerDay)}</span>,
    },
    {
      key: 'royalty',
      header: 'Роялти',
      align: 'right',
      sortVal: (c) => c.royaltyCoins,
      render: (c) =>
        c.royaltyCoins > 0 ? (
          <span className="font-semibold text-red">{nf(c.royaltyCoins)} 🪙</span>
        ) : (
          <Badge tone="green">без роялти</Badge>
        ),
    },
    { key: 'garage', header: 'Гараж', align: 'right', sortVal: (c) => c.garageSlots, render: (c) => `${c.garageSlots} мест` },
    { key: 'storage', header: 'Склад', align: 'right', sortVal: (c) => c.storageKg, render: (c) => `${nf(c.storageKg)} кг` },
    { key: 'ppl', header: 'Подселение', align: 'right', sortVal: (c) => c.maxPpl, render: (c) => `${c.maxPpl}` },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Card className="border-amber/30 bg-amber/5 p-3 text-xs leading-relaxed text-muted">
        Сравнение недвижимости: что дом/квартира даёт за деньги.{' '}
        <b className="text-txt">Роялти</b> (🪙 коины) — <b className="text-txt">постоянный расход</b>{' '}
        премиум-валюты за владение; «без роялти» — платишь только раз. <b className="text-txt">$/день</b> —
        содержание. <b className="text-txt">Окупаемости тут нет</b>: оплата за день у всех ~0.25% цены, то
        есть одинаковая для любого дома — сравнивай по роялти и по тому, что объект даёт (гараж, склад,
        подселение).
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg bg-bg p-0.5">
          {(
            [
              { k: 'all', l: 'Все' },
              { k: 'house', l: '🏠 Дома' },
              { k: 'apartment', l: '🏢 Квартиры' },
            ] as const
          ).map((t) => (
            <button
              key={t.k}
              onClick={() => setType(t.k)}
              className={`rounded-md px-3 py-1.5 text-sm transition ${
                type === t.k ? 'bg-surface-2 font-semibold text-txt shadow-sm' : 'text-muted hover:text-txt'
              }`}
            >
              {t.l}
            </button>
          ))}
        </div>

        <button
          onClick={() => setNoRoyalty((v) => !v)}
          className={`rounded-lg px-3 py-1.5 text-sm transition ${
            noRoyalty ? 'bg-green/15 font-semibold text-green' : 'border border-line text-muted hover:bg-surface-2 hover:text-txt'
          }`}
        >
          Только без роялти
        </button>

        <div className="ml-auto flex items-center rounded-lg border border-line bg-surface pl-2 focus-within:border-accent">
          <span className="text-xs text-muted">бюджет $</span>
          <input
            type="number"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            placeholder="любой"
            className="w-28 bg-transparent px-1.5 py-1 text-right text-xs tabular-nums outline-none placeholder:text-muted/50"
          />
        </div>
        <span className="text-sm text-muted">{data.length} вариантов</span>
      </div>

      <Card>
        <DataTable
          columns={columns}
          data={data}
          defaultSort={{ key: 'gos', dir: 1 }}
          rowKey={(c) => `${c.type}:${c.sampleNum}`}
          empty="Ничего не подходит под фильтр."
        />
      </Card>
    </div>
  );
}
