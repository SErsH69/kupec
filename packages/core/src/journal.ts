/**
 * Журнал сделок — «своя» функция продукта (не данные Majestic). Чистая логика
 * P&L. Два вида: `flip` (купил/продал) и `craft` (крафт: материалы → штуки →
 * продажа, с частичными продажами). Хранение/синхрон — на уровне приложения.
 */

export type TradeKind = 'flip' | 'craft';

/** Сделка. `flip`: sell==null — открыта. `craft`: продано soldUnits из qty. */
export interface Trade {
  id: string;
  item: string;
  /** Количество (для craft — сколько скрафчено). */
  qty: number;
  /** Цена покупки за штуку (flip; для craft — себестоимость/шт, производная). */
  buy: number;
  /** Цена продажи за штуку (flip; null — не продано). */
  sell: number | null;
  server?: string;
  note?: string;
  createdAt: number;
  closedAt?: number | null;

  /** Вид сделки (по умолчанию flip). */
  kind?: TradeKind;
  // --- поля крафта ---
  /** Суммарные затраты на материалы. */
  materials?: number | null;
  /** Цена выставления за штуку. */
  listPrice?: number | null;
  /** Сколько штук продано. */
  soldUnits?: number | null;
  /** Фактическая выручка от проданных. */
  soldRevenue?: number | null;
}

export interface TradePnl {
  cost: number;
  revenue: number | null;
  pnl: number | null;
  roi: number | null;
  open: boolean;
}

/** P&L простой (flip) сделки. */
export function tradePnl(t: Trade): TradePnl {
  const cost = t.qty * t.buy;
  const open = t.sell == null;
  const revenue = open ? null : t.qty * (t.sell as number);
  const pnl = revenue == null ? null : revenue - cost;
  const roi = pnl != null && cost > 0 ? (pnl / cost) * 100 : null;
  return { cost, revenue, pnl, roi, open };
}

export interface CraftMetrics {
  /** Скрафчено штук. */
  crafted: number;
  /** Суммарные материалы. */
  materials: number;
  /** Себестоимость за штуку. */
  costPerUnit: number;
  /** Продано штук. */
  soldUnits: number;
  /** Непроданные штуки. */
  unsold: number;
  /** Цена выставления за штуку. */
  listPrice: number | null;
  /** Выручка от проданных. */
  soldRevenue: number;
  /** Реализованная прибыль (по проданной части). */
  realized: number;
  /** ROI по проданной части, %. */
  roi: number | null;
  /** Себестоимость непроданного (деньги «в товаре»). */
  invested: number;
  /** Есть непроданные штуки. */
  open: boolean;
}

/** Метрики крафт-сделки. */
export function craftMetrics(t: Trade): CraftMetrics {
  const crafted = t.qty || 0;
  const materials = t.materials ?? (t.buy != null ? t.buy * crafted : 0);
  const costPerUnit = crafted > 0 ? materials / crafted : 0;
  const soldUnits = Math.min(t.soldUnits ?? 0, crafted);
  const listPrice = t.listPrice ?? null;
  const soldRevenue =
    t.soldRevenue ??
    (listPrice != null ? listPrice * soldUnits : t.sell != null ? t.sell * soldUnits : 0);
  const soldCost = costPerUnit * soldUnits;
  const realized = soldRevenue - soldCost;
  const roi = soldCost > 0 ? (realized / soldCost) * 100 : null;
  const unsold = crafted - soldUnits;
  const invested = costPerUnit * unsold;
  return {
    crafted,
    materials,
    costPerUnit,
    soldUnits,
    unsold,
    listPrice,
    soldRevenue,
    realized,
    roi,
    invested,
    open: unsold > 0,
  };
}

/** Открыта ли сделка (есть непроданное). */
export function isOpen(t: Trade): boolean {
  return t.kind === 'craft' ? craftMetrics(t).open : t.sell == null;
}

/** Реализованная часть сделки (прибыль/выручка/себестоимость по проданному). */
function realizedOf(t: Trade): { realized: number; revenue: number; cost: number } {
  if (t.kind === 'craft') {
    const m = craftMetrics(t);
    return { realized: m.realized, revenue: m.soldRevenue, cost: m.costPerUnit * m.soldUnits };
  }
  const p = tradePnl(t);
  if (p.open) return { realized: 0, revenue: 0, cost: 0 };
  return { realized: p.pnl ?? 0, revenue: p.revenue ?? 0, cost: p.cost };
}

/** Статистика по одному товару (агрегат сделок с этим названием). */
export interface ItemStat {
  item: string;
  count: number;
  realized: number;
  revenue: number;
  cost: number;
  roi: number | null;
}

/** Агрегат по виду сделки (flip/craft). */
export interface KindStat {
  count: number;
  realized: number;
  cost: number;
  roi: number | null;
}

/** Прибыль за неделю (ts — начало недели, пн 00:00 UTC). */
export interface WeekStat {
  ts: number;
  realized: number;
}

export interface JournalAnalytics {
  /** Товары по убыванию прибыли. */
  byItem: ItemStat[];
  flip: KindStat;
  craft: KindStat;
  /** Прибыль по неделям, по возрастанию времени. */
  byWeek: WeekStat[];
  totalRealized: number;
  totalRevenue: number;
}

const DAY_MS = 86_400_000;

/** Начало недели (понедельник 00:00 UTC) для метки. Эпоха 1970-01-01 — четверг. */
function weekStart(ts: number): number {
  const days = Math.floor(ts / DAY_MS);
  const dow = (days + 4) % 7; // 0=вс … 6=сб
  const sinceMon = (dow + 6) % 7;
  return (days - sinceMon) * DAY_MS;
}

/** Аналитика журнала: что приносит больше денег, крафт vs перекуп, прибыль по неделям. */
export function journalAnalytics(trades: Trade[]): JournalAnalytics {
  const items = new Map<string, ItemStat>();
  const flip: KindStat = { count: 0, realized: 0, cost: 0, roi: null };
  const craft: KindStat = { count: 0, realized: 0, cost: 0, roi: null };
  const weeks = new Map<number, number>();
  let totalRealized = 0;
  let totalRevenue = 0;

  for (const t of trades) {
    const { realized, revenue, cost } = realizedOf(t);
    totalRealized += realized;
    totalRevenue += revenue;

    const it = items.get(t.item) ?? {
      item: t.item,
      count: 0,
      realized: 0,
      revenue: 0,
      cost: 0,
      roi: null,
    };
    it.count += 1;
    it.realized += realized;
    it.revenue += revenue;
    it.cost += cost;
    items.set(t.item, it);

    const k = t.kind === 'craft' ? craft : flip;
    k.count += 1;
    k.realized += realized;
    k.cost += cost;

    if (revenue !== 0 || realized !== 0) {
      const w = weekStart(t.closedAt ?? t.createdAt);
      weeks.set(w, (weeks.get(w) ?? 0) + realized);
    }
  }

  const withRoi = <T extends { realized: number; cost: number; roi: number | null }>(s: T): T => {
    s.roi = s.cost > 0 ? (s.realized / s.cost) * 100 : null;
    return s;
  };

  return {
    byItem: [...items.values()].map(withRoi).sort((a, b) => b.realized - a.realized),
    flip: withRoi(flip),
    craft: withRoi(craft),
    byWeek: [...weeks.entries()].map(([ts, realized]) => ({ ts, realized })).sort((a, b) => a.ts - b.ts),
    totalRealized,
    totalRevenue,
  };
}

/**
 * Статус сделки для UI (цвет/фильтр):
 * - `attention` — не хватает данных: у крафта нет цены выставления или нулевые
 *   материалы; у flip — не задана цена покупки;
 * - `active` — открыта и выставлена (есть цена), ждёт продажи;
 * - `done` — всё продано / закрыто.
 */
export type TradeStatus = 'attention' | 'active' | 'done';

export function tradeStatus(t: Trade): TradeStatus {
  if (t.kind === 'craft') {
    const m = craftMetrics(t);
    if (m.materials <= 0) return 'attention';
    if (!m.open) return 'done';
    if (m.listPrice == null || m.listPrice <= 0) return 'attention';
    return 'active';
  }
  if (!(t.buy > 0)) return 'attention';
  return t.sell != null ? 'done' : 'active';
}

export interface JournalSummary {
  open: number;
  closed: number;
  /** Вложено в открытые позиции (себестоимость непроданного). */
  invested: number;
  /** Реализованная прибыль. */
  realized: number;
  /** Валовая выручка от проданного («на сколько продал всего»). */
  soldRevenue: number;
  /** ROI по реализованному, %. */
  roi: number;
  /** Стоимость непроданных товаров по цене выставления («сейчас в продаже»). */
  listedValue: number;
  /** Непроданных штук выставлено. */
  listedUnits: number;
}

/** Сводка по журналу (обрабатывает flip и craft). */
export function journalSummary(trades: Trade[]): JournalSummary {
  let open = 0;
  let closed = 0;
  let invested = 0;
  let realized = 0;
  let realizedCost = 0;
  let soldRevenue = 0;
  let listedValue = 0;
  let listedUnits = 0;

  for (const t of trades) {
    if (t.kind === 'craft') {
      const m = craftMetrics(t);
      if (m.open) open++;
      else closed++;
      invested += m.invested;
      realized += m.realized;
      realizedCost += m.costPerUnit * m.soldUnits;
      soldRevenue += m.soldRevenue;
      if (m.unsold > 0 && m.listPrice != null) {
        listedValue += m.unsold * m.listPrice;
        listedUnits += m.unsold;
      }
    } else {
      const p = tradePnl(t);
      if (p.open) {
        open++;
        invested += p.cost;
      } else {
        closed++;
        realized += p.pnl ?? 0;
        realizedCost += p.cost;
        soldRevenue += p.revenue ?? 0;
      }
    }
  }

  const roi = realizedCost > 0 ? (realized / realizedCost) * 100 : 0;
  return { open, closed, invested, realized, soldRevenue, roi, listedValue, listedUnits };
}
