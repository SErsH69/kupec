/**
 * Бизнесы / офисы / склады — справочник-каталог (снимок Fletcher Wiki).
 *
 * ⚠️ Это НЕ окупаемость: дохода бизнесов ни в публичном API, ни на вики нет —
 * только гос-цена, аренда за день, роялти (коины) и вместимость склада. Поэтому
 * тут сравнение «что сколько стоит у государства и что даёт», а не ROI.
 */
import {
  BUSINESSES,
  BUSINESS_KINDS,
  type BusinessGroup,
  type BusinessItem,
  type BusinessKindDef,
} from './data';

/** Карта slug → определение вида. */
const KIND_BY_SLUG = new Map<string, BusinessKindDef>(BUSINESS_KINDS.map((k) => [k.slug, k]));

/** Русское название вида по слагу (или сам слаг, если неизвестен). */
export function kindLabel(slug: string): string {
  return KIND_BY_SLUG.get(slug)?.label ?? slug;
}

/** Строка каталога: объект с подставленным названием вида и группой. */
export interface BusinessRow extends BusinessItem {
  label: string;
  group: BusinessGroup;
  rent: number;
  royalty: number;
  weight: number;
}

/** Все объекты (опционально одной группы), с названием вида. Сортировка: группа → вид → гос-цена. */
export function businessList(group?: BusinessGroup): BusinessRow[] {
  const groupOrder: BusinessGroup[] = ['business', 'property'];
  return BUSINESSES.map((it) => {
    const def = KIND_BY_SLUG.get(it.kind);
    return {
      ...it,
      label: def?.label ?? it.kind,
      group: def?.group ?? 'business',
      rent: it.rent ?? 0,
      royalty: it.royalty ?? 0,
      weight: it.weight ?? 0,
    };
  })
    .filter((r) => !group || r.group === group)
    .sort((a, b) => {
      if (a.group !== b.group) return groupOrder.indexOf(a.group) - groupOrder.indexOf(b.group);
      if (a.label !== b.label) return a.label.localeCompare(b.label, 'ru');
      return a.gos - b.gos;
    });
}

/** Сводка по виду: диапазон гос-цены, аренда/роялти/склад, сколько объектов. */
export interface BusinessConfig {
  slug: string;
  label: string;
  group: BusinessGroup;
  count: number;
  gosMin: number;
  gosMax: number;
  rent: number;
  royalty: number;
  weight: number;
}

/** Схлопывает каталог по видам (как realtyConfigs для недвижимости). */
export function businessConfigs(group?: BusinessGroup): BusinessConfig[] {
  const rows = businessList(group);
  const byKind = new Map<string, BusinessRow[]>();
  for (const r of rows) {
    const arr = byKind.get(r.kind) ?? [];
    arr.push(r);
    byKind.set(r.kind, arr);
  }
  const configs: BusinessConfig[] = [];
  for (const [slug, arr] of byKind) {
    const gos = arr.map((r) => r.gos);
    const first = arr[0]!;
    configs.push({
      slug,
      label: first.label,
      group: first.group,
      count: arr.length,
      gosMin: Math.min(...gos),
      gosMax: Math.max(...gos),
      rent: first.rent,
      royalty: first.royalty,
      weight: first.weight,
    });
  }
  const groupOrder: BusinessGroup[] = ['business', 'property'];
  return configs.sort((a, b) => {
    if (a.group !== b.group) return groupOrder.indexOf(a.group) - groupOrder.indexOf(b.group);
    return a.gosMin - b.gosMin;
  });
}
