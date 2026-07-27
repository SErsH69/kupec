import { describe, expect, it } from 'vitest';
import { computeFarm, computeFarmRoutes, farmType } from './farm';
import type { GovPrice } from './data/index';
import type { MarketRow } from './types';

const item = (name: string, avg: number | null, turnover: number | null = null): MarketRow => ({
  id: name,
  name,
  total: null,
  sold: null,
  avg,
  min: null,
  max: null,
  turnover,
});

describe('farmType', () => {
  it('классифицирует по ключевым словам', () => {
    expect(farmType('Железная руда')).toBe('Руда');
    expect(farmType('Сосновое бревно')).toBe('Дерево');
    expect(farmType('Мясо оленя')).toBe('Мясо/охота');
  });
  it('рыба по regex или списку', () => {
    expect(farmType('Свежая рыба')).toBe('Рыба');
    expect(farmType('плотва')).toBe('Рыба'); // из набора FISH
  });
  it('урожай из набора CROPS', () => {
    expect(farmType('пшеница')).toBe('Урожай');
  });
  it('не сырьё -> null', () => {
    expect(farmType('Часы Rolex')).toBeNull();
  });
});

describe('computeFarm', () => {
  it('отбирает сырьё с avg>0 и сортирует по обороту', () => {
    const rows = [
      item('Железная руда', 100, 5000),
      item('Часы Rolex', 100000, 999999), // не сырьё — отсеивается
      item('пшеница', 10, 20000),
      item('Мясо оленя', 0, 0), // avg=0 — отсеивается
    ];
    const out = computeFarm(rows);
    expect(out.map((r) => r.name)).toEqual(['пшеница', 'Железная руда']);
    expect(out[0]!.farmCat).toBe('Урожай');
  });
});

describe('computeFarmRoutes', () => {
  const gov = (name: string, max: number, cat = 'Клады / Тайники / Руда'): GovPrice => ({
    name,
    cat,
    min: 0,
    max,
    pmin: 0,
    pmax: 0,
  });

  it('выбирает скупщика, когда он берёт дороже рынка', () => {
    const rows = [item('Железная руда', 100, 5000)];
    const out = computeFarmRoutes(rows, [gov('Железная руда', 150)]);
    expect(out[0]!.npcBuy).toBe(150);
    expect(out[0]!.bestVenue).toBe('npc');
    expect(out[0]!.bestPrice).toBe(150);
    expect(out[0]!.npcCat).toBe('Клады / Тайники / Руда');
  });

  it('рынок, когда скупщик дешевле или его нет', () => {
    const rows = [item('Железная руда', 200, 5000), item('пшеница', 10, 20000)];
    const out = computeFarmRoutes(rows, [gov('Железная руда', 150)]);
    const ore = out.find((r) => r.name === 'Железная руда')!;
    const wheat = out.find((r) => r.name === 'пшеница')!;
    expect(ore.bestVenue).toBe('market'); // 200 > 150
    expect(wheat.npcBuy).toBeNull(); // нет в гос-ценах
    expect(wheat.bestVenue).toBe('market');
  });
});
