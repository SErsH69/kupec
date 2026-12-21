import type { MarketRow } from './types';
import {
  CONTRABAND,
  type ContrabandCategory,
  type ContrabandSection,
} from './data/index';

/** Строка лута контрабанды с живой рыночной ценой (join по id предмета). */
export interface ContrabandLoot {
  id: number;
  title: string;
  category: ContrabandCategory;
  /** Средняя цена на рынке ($), null — нет в рынке/нет цены. */
  avg: number | null;
  min: number | null;
  max: number | null;
  /** Продаж в день (ликвидность). */
  perDay: number | null;
}

/** Карта `id → строка рынка` для предметов (path items). */
function marketById(rows: MarketRow[]): Map<number, MarketRow> {
  const m = new Map<number, MarketRow>();
  for (const r of rows) {
    if (r.id == null) continue;
    if (r._path && r._path !== 'items') continue;
    const id = Number(r.id);
    if (Number.isFinite(id) && !m.has(id)) m.set(id, r);
  }
  return m;
}

/**
 * Лут раздела контрабанды, обогащённый живым рынком и отсортированный по цене
 * (дороже сверху). Предметы без цены (нет на рынке) уходят вниз. Это и есть
 * ответ «что выгоднее всего выносить» — предмет-справочник наш, цена — из API.
 */
export function contrabandLoot(
  section: ContrabandSection,
  rows: MarketRow[],
): ContrabandLoot[] {
  const idx = marketById(rows);
  const out: ContrabandLoot[] = [];
  for (const cat of Object.keys(section.items) as ContrabandCategory[]) {
    for (const it of section.items[cat]) {
      const r = idx.get(it.id);
      out.push({
        id: it.id,
        title: it.title,
        category: cat,
        avg: r?.avg ?? null,
        min: r?.min ?? null,
        max: r?.max ?? null,
        perDay: r?.perDay ?? null,
      });
    }
  }
  out.sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));
  return out;
}

/** Минуты от начала суток для "HH:MM". */
function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/** Следующий спавн из расписания относительно текущей минуты суток. */
export interface NextSpawn {
  at: string;
  /** Минут до спавна (с переносом через полночь). */
  inMin: number;
}

/**
 * Ближайшее время спавна из списка `spawnTimes` после `nowMin` (минуты суток,
 * 0..1439). С переносом через полночь. Пустой список → null.
 */
export function nextSpawn(spawnTimes: string[], nowMin: number): NextSpawn | null {
  if (!spawnTimes.length) return null;
  const times = spawnTimes.map(toMinutes).sort((a, b) => a - b);
  for (const t of times) {
    if (t > nowMin) return { at: fmt(t), inMin: t - nowMin };
  }
  // всё расписание позади — первый слот завтра
  const t = times[0]!;
  return { at: fmt(t), inMin: 24 * 60 - nowMin + t };
}

function fmt(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Все разделы контрабанды (снимок). */
export function contrabandSections(): ContrabandSection[] {
  return CONTRABAND;
}
