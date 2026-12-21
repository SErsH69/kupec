import { ROBBERY, type Rarity, type RobberyItem } from './data/index';

/** Premium-бонус скупки лута ограбления: +25% к цене (100 дней Premium). */
export const PREMIUM_MULT = 1.25;

/** Русские подписи редкости. */
export const RARITY_LABEL: Record<Rarity, string> = {
  Common: 'Обычный',
  Uncommon: 'Необычный',
  Rare: 'Редкий',
  Epic: 'Эпический',
  Legendary: 'Легендарный',
};

/** Порядок редкости (по возрастанию ценности) — для сортировки/цвета. */
export const RARITY_ORDER: Record<Rarity, number> = {
  Common: 0,
  Uncommon: 1,
  Rare: 2,
  Epic: 3,
  Legendary: 4,
};

/** Строка ограбления с ценой (с учётом Premium) и плотностью $/кг. */
export interface RobberyRow extends RobberyItem {
  /** Итоговая цена с учётом бонуса. */
  price: number;
  /** Цена за килограмм (вес — главное ограничение при переноске). */
  perKg: number;
}

/**
 * Лут ограбления домов. Вес ограничивает, сколько унесёшь, поэтому ключевая
 * метрика — $/кг (плотность ценности), по ней и сортируем. `premium` включает
 * бонус +25% (100 дней Premium). Данные — фикс-цены скупки (снимок вики), не рынок.
 */
export function computeRobbery(premium = false): RobberyRow[] {
  const mult = premium ? PREMIUM_MULT : 1;
  return ROBBERY.map((it) => {
    const price = Math.round(it.sellPrice * mult);
    return { ...it, price, perKg: it.weight > 0 ? price / it.weight : 0 };
  }).sort((a, b) => b.perKg - a.perKg);
}
