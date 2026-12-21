import { describe, expect, it } from 'vitest';
import { businessConfigs, businessList, kindLabel } from './businesses';

describe('businesses каталог', () => {
  it('kindLabel переводит слаг, неизвестный отдаёт как есть', () => {
    expect(kindLabel('warehouse')).toBe('Склад');
    expect(kindLabel('gas_station')).toBe('Заправка');
    expect(kindLabel('nope_x')).toBe('nope_x');
  });

  it('businessList проставляет название и дефолты полей', () => {
    const all = businessList();
    expect(all.length).toBeGreaterThan(100);
    const barber = all.find((r) => r.kind === 'barbershop')!;
    expect(barber.label).toBe('Барбершоп');
    expect(barber.rent).toBe(0);
    expect(barber.weight).toBe(0);
    // бизнесы идут раньше офисов/складов
    expect(all[0]!.group).toBe('business');
  });

  it('фильтр по группе property отдаёт только офисы/склады', () => {
    const props = businessList('property');
    expect(props.every((r) => r.group === 'property')).toBe(true);
    const wh = props.find((r) => r.kind === 'warehouse')!;
    expect(wh.weight).toBe(16000);
    expect(wh.rent).toBe(38000);
  });

  it('businessConfigs схлопывает по виду с диапазоном гос-цены', () => {
    const cfg = businessConfigs();
    const gas = cfg.find((c) => c.slug === 'gas_station')!;
    expect(gas.count).toBe(12);
    expect(gas.gosMin).toBe(1500000);
    expect(gas.gosMax).toBe(7500000);
    const office = cfg.find((c) => c.slug === 'office')!;
    expect(office.rent).toBe(17000);
    expect(office.weight).toBe(0);
  });
});
