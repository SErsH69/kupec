'use client';

import { useMemo, useState } from 'react';
import { buildCraftTree, computeRecipes, money, type CraftNode, type CraftResult } from '@kupec/core';
import { useStore } from '../../lib/store';
import { Badge, Card, DataTable, type Column } from '../ui';

export function CraftTab() {
  const { items } = useStore();
  const [useChance, setUseChance] = useState(true);
  const [selfCraft, setSelfCraft] = useState(true);

  const data = useMemo(
    () => computeRecipes(items, { useChance, selfCraft }),
    [items, useChance, selfCraft],
  );

  // Топ-5 рецептов по недельному профиту (с учётом спроса) — как в прототипе.
  const picks = useMemo(
    () =>
      data
        .filter((r) => (r.weekly ?? 0) > 0 && (!useChance || r.ch[1] >= 30))
        .sort((a, b) => (b.weekly ?? 0) - (a.weekly ?? 0))
        .slice(0, 5),
    [data, useChance],
  );

  // В таблице — остальное: топ уже вынесен карточками выше, дублировать не нужно.
  const rest = useMemo(() => {
    const top = new Set(picks.map((r) => r.out));
    return data.filter((r) => !top.has(r.out));
  }, [data, picks]);

  const columns: Column<CraftResult>[] = [
    {
      key: 'out',
      header: 'Крафт',
      sortVal: (r) => r.out,
      render: (r) => (
        <span className="flex items-center gap-2">
          <span className="truncate">{r.out}</span>
          <Badge>ур.{r.lvl}</Badge>
          {r.outUnknown && <Badge tone="amber">нет цены</Badge>}
        </span>
      ),
    },
    { key: 'cost', header: 'Себест.', align: 'right', sortVal: (r) => r.cost, render: (r) => money(r.cost) },
    {
      key: 'revenue',
      header: 'Выручка',
      align: 'right',
      sortVal: (r) => r.revenue ?? -Infinity,
      render: (r) => money(r.revenue),
    },
    {
      key: 'profit',
      header: 'Профит',
      align: 'right',
      sortVal: (r) => r.profit ?? -Infinity,
      render: (r) =>
        r.profit == null ? '—' : (
          <span className={`font-semibold ${r.profit >= 0 ? 'text-green' : 'text-red'}`}>
            {money(r.profit)}
          </span>
        ),
    },
    {
      key: 'roi',
      header: 'ROI',
      align: 'right',
      sortVal: (r) => r.roi ?? -Infinity,
      render: (r) => (r.roi == null ? '—' : `${r.roi.toFixed(0)}%`),
    },
    {
      key: 'perHour',
      header: 'В час',
      align: 'right',
      sortVal: (r) => r.perHour ?? -Infinity,
      render: (r) => money(r.perHour),
    },
    {
      key: 'bottleneck',
      header: 'Лимит',
      sortVal: (r) => r.bottleneck,
      render: (r) => <Badge tone={r.bottleneck === 'спрос' ? 'amber' : 'default'}>{r.bottleneck}</Badge>,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-4 text-sm">
        <Toggle checked={useChance} onChange={setUseChance} label="Учитывать шанс крафта" />
        <Toggle checked={selfCraft} onChange={setSelfCraft} label="Крафтить ингредиенты самому" />
      </div>

      {picks.length > 0 && (
        <div>
          <div className="mb-2 text-sm font-semibold">
            🔥 Крафтить на этой неделе <span className="font-normal text-muted">(по недельному профиту с учётом спроса)</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {picks.map((r, i) => (
              <PickCard key={r.out} n={i + 1} r={r} />
            ))}
          </div>
        </div>
      )}

      <Card>
        {picks.length > 0 && (
          <div className="border-b border-line px-3 py-2 text-xs text-muted">
            Остальные рецепты — топ‑5 выше карточками.
          </div>
        )}
        <DataTable
          columns={columns}
          data={picks.length > 0 ? rest : data}
          defaultSort={{ key: 'perHour', dir: -1 }}
          rowKey={(r) => r.out}
          empty="Импортируй раздел «Предметы» — появятся расчёты крафта."
          renderExpanded={(r) => <CraftBreakdown recipe={r} items={items} />}
        />
      </Card>
    </div>
  );
}

function PickCard({ n, r }: { n: number; r: CraftResult }) {
  return (
    <Card className="p-3">
      <div className="flex items-center gap-1.5">
        <span className="text-sm font-semibold">
          {n}. {r.out}
        </span>
        <Badge>ур.{r.lvl}</Badge>
        <span className="ml-auto text-[11px] text-muted">
          шанс {r.ch[0]}–{r.ch[1]}%
        </span>
      </div>
      <div className="mt-2 text-xs leading-relaxed">
        <div className="flex justify-between">
          <span className="text-muted">профит/нед</span>
          <span className="font-bold text-green">{money(r.weekly)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">профит/крафт</span>
          <span className="tabular-nums">{money(r.profit)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">спрос</span>
          <span className="tabular-nums">{r.outSold == null ? '—' : `${r.outSold} шт/нед`}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">себест.</span>
          <span className="tabular-nums">{money(r.cost)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">лимит</span>
          <Badge tone={r.bottleneck === 'спрос' ? 'amber' : 'default'}>{r.bottleneck}</Badge>
        </div>
      </div>
    </Card>
  );
}

/** Дерево «крафтить или купить»: по каждой позиции — где взять дешевле, рекурсивно. */
function CraftBreakdown({ recipe, items }: { recipe: CraftResult; items: Parameters<typeof buildCraftTree>[1] }) {
  const tree = useMemo(() => buildCraftTree(recipe.out, items), [recipe.out, items]);
  const save = tree.market != null && tree.craft != null ? tree.market - tree.craft : null;
  return (
    <div className="text-xs">
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-muted">Дерево «крафтить или купить» — на каждом узле дешевле:</span>
        {tree.craft != null && <span className="text-muted">крафт {money(tree.craft)}/шт</span>}
        {tree.market != null && <span className="text-muted">· рынок {money(tree.market)}/шт</span>}
        {save != null && save > 0 && (
          <span className="font-semibold text-green">крафт дешевле на {money(save)}/шт</span>
        )}
        {save != null && save <= 0 && <span className="font-semibold text-amber">выгоднее купить</span>}
      </div>
      <div className="flex items-center gap-2 border-b border-line/40 pb-1 text-[10px] uppercase tracking-wide text-muted">
        <span className="w-3 shrink-0" />
        <span className="flex-1">Позиция</span>
        <span className="w-16 text-right">рынок/шт</span>
        <span className="w-16 text-right">крафт/шт</span>
        <span className="w-14 text-center">как</span>
        <span className="w-20 text-right">сумма</span>
      </div>
      {tree.children.map((c, i) => (
        <TreeRow key={c.name + i} node={c} depth={0} />
      ))}
    </div>
  );
}

function TreeRow({ node, depth }: { node: CraftNode; depth: number }) {
  const [open, setOpen] = useState(depth === 0 && node.via === 'craft');
  const canExpand = node.craftable && node.children.length > 0;
  const total = node.best != null ? node.best * node.need : null;
  return (
    <>
      <div className="flex items-center gap-2 border-b border-line/20 py-1">
        <button
          onClick={() => canExpand && setOpen((o) => !o)}
          className={`w-3 shrink-0 text-muted ${canExpand ? 'hover:text-txt' : 'cursor-default opacity-0'}`}
          style={{ marginLeft: depth * 14 }}
        >
          {canExpand ? (open ? '▾' : '▸') : '·'}
        </button>
        <span className="flex-1 truncate">
          {node.name} <span className="text-muted">×{node.need}</span>
        </span>
        <span className="w-16 text-right tabular-nums text-muted">
          {node.market != null ? money(node.market) : '—'}
        </span>
        <span className="w-16 text-right tabular-nums text-muted">
          {node.craft != null ? money(node.craft) : '—'}
        </span>
        <span className="flex w-14 justify-center">
          <Badge tone={node.via === 'craft' ? 'accent' : node.via === 'market' ? 'default' : 'amber'}>
            {node.via === 'craft' ? 'крафт' : node.via === 'market' ? 'купить' : 'нет'}
          </Badge>
        </span>
        <span className="w-20 text-right font-medium tabular-nums">{total != null ? money(total) : '—'}</span>
      </div>
      {open &&
        canExpand &&
        node.children.map((c, i) => <TreeRow key={c.name + i} node={c} depth={depth + 1} />)}
    </>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 select-none">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-[var(--color-accent)]" />
      <span className="text-muted">{label}</span>
    </label>
  );
}
