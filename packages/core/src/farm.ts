import type { MarketRow } from './types';
import { CLASSIFIERS, GOV_PRICES, type Classifiers, type GovPrice } from './data/index';

/** Категория сырья для фарма. */
export type FarmCategory = 'Руда' | 'Дерево' | 'Мясо/охота' | 'Рыба' | 'Урожай';

/**
 * Классификатор сырья по названию (farmType, line 1055). Точный порт.
 * Возвращает категорию фарма или null (не сырьё).
 */
export function farmType(
  name: unknown,
  classifiers: Classifiers = CLASSIFIERS,
): FarmCategory | null {
  const n = String(name).toLowerCase().trim();
  if (/руда/.test(n)) return 'Руда';
  if (/бревно/.test(n)) return 'Дерево';
  if (/мясо/.test(n)) return 'Мясо/охота';
  if (classifiers.fish.includes(n) || /рыб/.test(n)) return 'Рыба';
  if (classifiers.crops.includes(n)) return 'Урожай';
  return null;
}

/** Строка фарма — сырьё рынка с проставленной категорией. */
export interface FarmRow extends MarketRow {
  farmCat: FarmCategory;
}

/**
 * Отобрать сырьё для фарма (renderFarm, line 1065): только строки, где
 * `farmType != null && avg > 0`, с сортировкой по обороту (turnover) по убыванию.
 */
export function computeFarm(
  rows: MarketRow[],
  classifiers: Classifiers = CLASSIFIERS,
): FarmRow[] {
  return rows
    .map((r) => {
      const cat = farmType(r.name, classifiers);
      return cat && r.avg != null && r.avg > 0 ? { ...r, farmCat: cat } : null;
    })
    .filter((r): r is FarmRow => r !== null)
    .sort((a, b) => (b.turnover ?? 0) - (a.turnover ?? 0));
}

/** Сырьё фарма с подсказкой, где сдавать выгоднее — на рынок или скупщику (НПС). */
export interface FarmRoute extends FarmRow {
  /** Скупщик (НПС) берёт по (gov.max), либо null — нет в гос-ценах. */
  npcBuy: number | null;
  /** Какой скупщик (категория гос-цены). */
  npcCat: string | null;
  /** Лучшая цена продажи за штуку. */
  bestPrice: number;
  /** Где выгоднее сдавать. */
  bestVenue: 'market' | 'npc';
}

/**
 * Маршрут фарма: к каждому сырью добавляет цену скупщика (НПС buyback, `gov.max`)
 * и выбирает, где сдавать выгоднее — на рынок (avg) или скупщику. Скупщик выгоден,
 * когда берёт дороже рынка (и мгновенно, без ожидания покупателя).
 */
export function computeFarmRoutes(
  rows: MarketRow[],
  gov: GovPrice[] = GOV_PRICES,
  classifiers: Classifiers = CLASSIFIERS,
): FarmRoute[] {
  const govByName = new Map<string, GovPrice>();
  for (const g of gov) govByName.set(String(g.name).trim().toLowerCase(), g);
  return computeFarm(rows, classifiers).map((r) => {
    const g = govByName.get(String(r.name).trim().toLowerCase());
    const npcBuy = g && g.max != null && g.max > 0 ? g.max : null;
    const avg = r.avg as number; // computeFarm гарантирует avg > 0
    const useNpc = npcBuy != null && npcBuy > avg;
    return {
      ...r,
      npcBuy,
      npcCat: g ? g.cat : null,
      bestPrice: useNpc ? npcBuy : avg,
      bestVenue: useNpc ? 'npc' : 'market',
    };
  });
}
