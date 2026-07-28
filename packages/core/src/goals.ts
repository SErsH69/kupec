import type { MarketRow } from './types';
import { RECIPES, type Recipe } from './data/index';
import { bestUnitCost, itemIndex, nameKey, recipeIndex, type UnitCost } from './craft';
import { UPGRADE_LABEL, type UpgradeKind } from './upgrades';

/** Позиция цели: что нужно и сколько уже есть. */
export interface GoalItem {
  name: string;
  need: number;
  have: number;
  /** Раздел прокачки («Мастерская», «Кухня»…) — для группировки в таблице. */
  section?: string;
}

/** Взнос за уровень: платится в игре деньгами, материалами не покупается. */
export interface GoalFee {
  /** Тот же ярлык, что у позиций раздела («Мастерская · ур. 2»). */
  section: string;
  money: number;
  hours: number;
  /** Взнос уже внесён в игре — не считаем его в остатке. */
  paid?: boolean;
}

/** Привязка цели к конкретному дому/квартире (для прокачки). */
export interface GoalHouse {
  num: number;
  type: 'house' | 'apartment';
  /** За сколько куплен (цена у игрока/государства). */
  buyPrice?: number;
  /** Уровни при создании проекта — «было». */
  from: Partial<Record<UpgradeKind, number>>;
  /** Целевые уровни — «хочу». */
  to: Partial<Record<UpgradeKind, number>>;
}

/** Цель («прокачать дом», «собрать на тачку») — список нужных материалов. */
export interface Goal {
  id: string;
  name: string;
  items: GoalItem[];
  createdAt: number;
  note?: string;
  /** Взносы за улучшения — отдельная статья расходов помимо материалов. */
  fees?: GoalFee[];
  /** Если это прокачка дома — данные дома (номер, уровни, цена покупки). */
  house?: GoalHouse;
}

/** Состояние одного улучшения: было → сейчас (по отметкам) → цель. */
export interface HouseLevelState {
  kind: UpgradeKind;
  label: string;
  from: number;
  to: number;
  /** Достигнутый уровень: было + подряд идущие завершённые уровни (материалы + взнос). */
  current: number;
}

/**
 * Текущие уровни по каждому улучшению дома. «Завершён» уровень L, если все его
 * материалы набраны (have ≥ need) и взнос за него оплачен. current = «было» плюс
 * идущие подряд завершённые уровни.
 */
export function houseLevelStates(goal: Goal): HouseLevelState[] {
  const h = goal.house;
  if (!h) return [];
  const kinds = Object.keys(h.to) as UpgradeKind[];
  return kinds.map((k) => {
    const from = h.from[k] ?? 0;
    const to = h.to[k] ?? from;
    let current = from;
    for (let lvl = from + 1; lvl <= to; lvl++) {
      const sec = `${UPGRADE_LABEL[k]} · ур. ${lvl}`;
      const items = goal.items.filter((i) => i.section === sec);
      const fee = goal.fees?.find((f) => f.section === sec);
      const itemsDone = items.length > 0 && items.every((i) => i.have >= i.need);
      const feeDone = !fee || fee.paid === true;
      if (itemsDone && feeDone) current = lvl;
      else break;
    }
    return { kind: k, label: UPGRADE_LABEL[k], from, to, current };
  });
}

/**
 * Восстановить данные дома для СТАРОГО проекта (создан до появления `house`):
 * номер — из названия «… #N …», уровни — из секций «<Раздел> · ур. L».
 * null — не похоже на прокачку дома.
 */
export function deriveGoalHouse(goal: Goal): GoalHouse | null {
  if (goal.house) return goal.house;
  const m = goal.name.match(/#(\d+)/);
  if (!m) return null;
  const num = Number(m[1]);
  const type: 'house' | 'apartment' = /квартир/i.test(goal.name) ? 'apartment' : 'house';
  const labelToKind = new Map(
    (Object.entries(UPGRADE_LABEL) as [UpgradeKind, string][]).map(([k, v]) => [v, k]),
  );
  const seen: Partial<Record<UpgradeKind, { min: number; max: number }>> = {};
  for (const it of goal.items) {
    const sm = it.section?.match(/^(.+) · ур\. (\d+)$/);
    if (!sm) continue;
    const kind = labelToKind.get(sm[1]!);
    if (!kind) continue;
    const lvl = Number(sm[2]);
    const s = seen[kind] ?? { min: Infinity, max: -Infinity };
    s.min = Math.min(s.min, lvl);
    s.max = Math.max(s.max, lvl);
    seen[kind] = s;
  }
  const kinds = Object.keys(seen) as UpgradeKind[];
  if (!kinds.length) return null;
  const from: Partial<Record<UpgradeKind, number>> = {};
  const to: Partial<Record<UpgradeKind, number>> = {};
  for (const k of kinds) {
    from[k] = Math.max(0, seen[k]!.min - 1);
    to[k] = seen[k]!.max;
  }
  return { num, type, from, to };
}

/** Рыночная цена перепродажи дома (у игроков) по номеру. null — нет в данных. */
export function houseResale(
  rows: MarketRow[],
  num: number,
  type: 'house' | 'apartment',
): { avg: number | null; min: number | null; max: number | null } | null {
  const path = type === 'house' ? 'houses' : 'apartments';
  const row = rows.find((r) => r._path === path && String(r.id) === String(num));
  if (!row) return null;
  return { avg: row.avg ?? null, min: row.min ?? null, max: row.max ?? null };
}

/** Откуда выгоднее взять недостающее. */
export type GoalSource = 'buy' | 'craft' | 'none';

export interface GoalItemResult extends GoalItem {
  /** Сколько ещё не хватает (не меньше нуля). */
  left: number;
  done: boolean;
  /** Прогресс по позиции, 0..1. */
  progress: number;
  /** Средняя цена рынка. */
  market: number | null;
  /** Дно рынка. */
  min: number | null;
  /** Себестоимость крафта за штуку (null — рецепта нет или неоценим). */
  craft: number | null;
  /** Лучшая цена за штуку: дешевле купить или скрафтить. */
  unit: number | null;
  via: GoalSource;
  /** Сколько стоит добрать остаток по лучшей цене. */
  lineCost: number | null;
  /** Если ловить дно рынка. */
  lineMin: number | null;
  /** Продаж в день — насколько реально быстро набрать. */
  perDay: number | null;
  /** Дней закупки при текущем спросе (остаток / продажи в день). */
  daysToBuy: number | null;
}

export interface GoalResult {
  goal: Goal;
  items: GoalItemResult[];
  /** Всего единиц нужно / уже есть. */
  totalNeed: number;
  totalHave: number;
  /** Прогресс по цели в целом (по стоимости, если она известна, иначе по штукам), 0..1. */
  progress: number;
  /** Сколько денег нужно, чтобы закрыть остаток по лучшей цене. */
  remainingCost: number;
  /** То же, если ловить дно рынка. */
  remainingMin: number;
  /** Полная стоимость цели (всё количество, не только остаток). */
  totalCost: number;
  /** Позиции, для которых нет ни цены, ни рецепта. */
  unpriced: number;
  done: boolean;
  /** Сумма взносов за улучшения (не материалы — платятся в игре). */
  feesTotal: number;
  /** Часы на все улучшения. */
  feeHours: number;
  /** Взносы по разделам — для подписи в заголовке раздела. */
  feeBySection: Record<string, GoalFee>;
  /** Сколько всего осталось найти денег: остаток материалов + взносы. */
  remainingWithFees: number;
}

/**
 * Расчёт цели: чего и сколько не хватает, где брать дешевле и почём выйдет.
 * Себестоимость крафта — через ту же рекурсию, что в мастерской (bestUnitCost).
 */
export function computeGoal(goal: Goal, rows: MarketRow[], recipes: Recipe[] = RECIPES): GoalResult {
  const idx = itemIndex(rows);
  const byOut = recipeIndex(recipes);
  const memo: Record<string, UnitCost> = {};

  let totalNeed = 0;
  let totalHave = 0;
  let remainingCost = 0;
  let remainingMin = 0;
  let totalCost = 0;
  let unpriced = 0;
  let costKnown = 0;
  let costDone = 0;

  const items = goal.items.map((it): GoalItemResult => {
    const need = Math.max(0, it.need || 0);
    const have = Math.max(0, it.have || 0);
    const left = Math.max(0, need - have);
    const row = idx[nameKey(it.name)];
    const market = row?.avg ?? null;
    const min = row?.min ?? null;
    const perDay = row?.perDay ?? null;

    const uc = bestUnitCost(it.name, idx, byOut, memo, new Set());
    const craft = uc.craft;

    let unit: number | null;
    let via: GoalSource;
    if (market != null && craft != null) {
      unit = Math.min(market, craft);
      via = craft < market ? 'craft' : 'buy';
    } else if (market != null) {
      unit = market;
      via = 'buy';
    } else if (craft != null) {
      unit = craft;
      via = 'craft';
    } else {
      unit = null;
      via = 'none';
    }

    const lineCost = unit != null ? unit * left : null;
    const lineMin = min != null ? min * left : lineCost;

    totalNeed += need;
    totalHave += Math.min(have, need);
    if (unit == null) {
      if (left > 0) unpriced += 1;
    } else {
      remainingCost += lineCost ?? 0;
      remainingMin += lineMin ?? 0;
      totalCost += unit * need;
      costKnown += unit * need;
      costDone += unit * Math.min(have, need);
    }

    return {
      name: it.name,
      section: it.section,
      need,
      have,
      left,
      done: left === 0 && need > 0,
      progress: need > 0 ? Math.min(1, have / need) : 0,
      market,
      min,
      craft,
      unit,
      via,
      lineCost,
      lineMin,
      perDay,
      daysToBuy: perDay != null && perDay > 0 && left > 0 ? left / perDay : null,
    };
  });

  const progress =
    costKnown > 0 ? costDone / costKnown : totalNeed > 0 ? totalHave / totalNeed : 0;

  // Оплаченные взносы не входят в остаток, но остаются в feeBySection для подписи.
  const fees = goal.fees ?? [];
  const feesTotal = fees.reduce((s, f) => s + (f.paid ? 0 : f.money), 0);
  const feeHours = fees.reduce((s, f) => s + (f.paid ? 0 : f.hours), 0);
  const feeBySection: Record<string, GoalFee> = {};
  for (const f of fees) feeBySection[f.section] = f;

  return {
    goal,
    items,
    totalNeed,
    totalHave,
    progress,
    remainingCost,
    remainingMin,
    totalCost,
    unpriced,
    done: totalNeed > 0 && items.every((i) => i.left === 0),
    feesTotal,
    feeHours,
    feeBySection,
    remainingWithFees: remainingCost + feesTotal,
  };
}
