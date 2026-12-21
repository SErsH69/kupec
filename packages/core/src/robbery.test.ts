import { describe, it, expect } from 'vitest';
import { computeRobbery, PREMIUM_MULT, RARITY_LABEL } from './robbery';
import { ROBBERY } from './data/index';

describe('computeRobbery', () => {
  it('отдаёт все предметы, отсортированные по $/кг (плотность сверху)', () => {
    const rows = computeRobbery();
    expect(rows).toHaveLength(ROBBERY.length);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i - 1]!.perKg).toBeGreaterThanOrEqual(rows[i]!.perKg);
    }
  });

  it('без Premium цена = базовой, perKg = price/weight', () => {
    const rows = computeRobbery(false);
    const diamond = rows.find((r) => r.name === 'Кейс с алмазами')!;
    expect(diamond.price).toBe(2851);
    expect(diamond.perKg).toBeCloseTo(2851 / 0.43, 2);
    // кейс с алмазами (0.43 кг, $2851) — очень плотный, должен быть вверху
    expect(rows[0]!.name).toBe('Кейс с алмазами');
  });

  it('Premium даёт +25%', () => {
    const base = computeRobbery(false).find((r) => r.name === 'Бобина')!;
    const prem = computeRobbery(true).find((r) => r.name === 'Бобина')!;
    expect(prem.price).toBe(Math.round(base.sellPrice * PREMIUM_MULT));
    expect(prem.price).toBe(2475);
  });

  it('есть русские подписи для всех редкостей в данных', () => {
    for (const it of ROBBERY) expect(RARITY_LABEL[it.rarity]).toBeTruthy();
  });
});
