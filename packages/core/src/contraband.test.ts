import { describe, it, expect } from 'vitest';
import { contrabandLoot, nextSpawn, contrabandSections } from './contraband';
import type { MarketRow } from './types';

const sections = contrabandSections();
const stash = sections.find((s) => s.kind === 'stash')!;

function row(id: number, avg: number, perDay = 5): MarketRow {
  return { id, name: 'x', avg, min: avg, max: avg, sold: 10, perDay, _path: 'items' } as MarketRow;
}

describe('contraband data', () => {
  it('есть два раздела: схрон и поставка', () => {
    expect(sections.map((s) => s.kind).sort()).toEqual(['delivery', 'stash']);
  });
  it('у схрона три группы зон и три категории лута', () => {
    expect(stash.groups).toHaveLength(3);
    expect(Object.keys(stash.items).sort()).toEqual(['chemical', 'industrial', 'mechanical']);
  });
});

describe('contrabandLoot', () => {
  it('join по id, сортировка по цене (дороже сверху), без цены — вниз', () => {
    // возьмём два реальных id из схрона
    const [a, b] = stash.items.industrial;
    const rows = [row(a!.id, 1000), row(b!.id, 5000)];
    const loot = contrabandLoot(stash, rows);
    // первый — самый дорогой с ценой
    expect(loot[0]!.avg).toBe(5000);
    expect(loot[0]!.id).toBe(b!.id);
    // предметы без рынка идут в конец с avg=null
    expect(loot[loot.length - 1]!.avg).toBeNull();
    // всего — столько же, сколько предметов во всех категориях
    const total =
      stash.items.industrial.length + stash.items.mechanical.length + stash.items.chemical.length;
    expect(loot).toHaveLength(total);
  });
  it('игнорирует строки не из items и несуществующие id', () => {
    const [a] = stash.items.industrial;
    const rows = [{ ...row(a!.id, 999), _path: 'vehicles' } as MarketRow];
    const loot = contrabandLoot(stash, rows);
    expect(loot.find((l) => l.id === a!.id)!.avg).toBeNull();
  });
});

describe('nextSpawn', () => {
  it('ближайший слот после текущей минуты', () => {
    // 10:00..22:00 через 4ч; сейчас 09:30 → 10:00 через 30 мин
    const ns = nextSpawn(['02:00', '06:00', '10:00', '14:00'], 9 * 60 + 30);
    expect(ns).toEqual({ at: '10:00', inMin: 30 });
  });
  it('перенос через полночь, когда всё расписание позади', () => {
    const ns = nextSpawn(['02:00', '06:00'], 23 * 60); // 23:00
    expect(ns!.at).toBe('02:00');
    expect(ns!.inMin).toBe(60 + 2 * 60); // до полуночи 60 + 120
  });
  it('пустое расписание → null', () => {
    expect(nextSpawn([], 100)).toBeNull();
  });
});
