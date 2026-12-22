import { describe, expect, it } from 'vitest';
import {
  CATEGORY_COLOR,
  ICON_SHAPES,
  ITEM_CATEGORIES,
  itemCategory,
  type ItemCategory,
} from './icons';

describe('itemCategory', () => {
  it('раздел рынка главнее названия', () => {
    expect(itemCategory('Bugatti Veyron', 'vehicles')).toBe('vehicle');
    expect(itemCategory('Дом №5', 'houses')).toBe('house');
    expect(itemCategory('Квартира', 'apartments')).toBe('house');
    expect(itemCategory('Футболка', 'clothes')).toBe('clothing');
  });

  it('боеприпасы отделяются от оружия', () => {
    expect(itemCategory('Патроны 7.62')).toBe('ammo');
    expect(itemCategory('Патрон 9мм')).toBe('ammo');
    expect(itemCategory('Помповый дробовик')).toBe('weapon');
    expect(itemCategory('Штурмовой дробовик Mk2')).toBe('weapon');
  });

  it('сырьё фарма по названию', () => {
    expect(itemCategory('Никелевая руда')).toBe('ore');
    expect(itemCategory('Сосновое бревно')).toBe('wood');
    expect(itemCategory('Мясо дикой свиньи')).toBe('meat');
    expect(itemCategory('Прибрежный Басс')).toBe('fish');
    expect(itemCategory('Пшеница')).toBe('crop');
    expect(itemCategory('Шампиньон обыкновенный')).toBe('crop');
  });

  it('материалы, еда, напитки, ценный лут', () => {
    expect(itemCategory('Сталь')).toBe('material');
    expect(itemCategory('Обработанная древесина')).toBe('wood');
    expect(itemCategory('Гамбургер')).toBe('food');
    expect(itemCategory('Пиво Pißwasser')).toBe('drink');
    expect(itemCategory('Стакан Кофе')).toBe('drink');
    expect(itemCategory('Золотой слиток')).toBe('jewelry');
    expect(itemCategory('Коробка с фейерверками 1')).toBe('firework');
    expect(itemCategory('Металлоискатель')).toBe('tool');
    expect(itemCategory('Лопата')).toBe('tool');
  });

  it('неизвестное → item', () => {
    expect(itemCategory('Нечто странное')).toBe('item');
    expect(itemCategory('')).toBe('item');
    expect(itemCategory(null)).toBe('item');
  });

  it('у каждой категории есть цвет и геометрия', () => {
    for (const c of ITEM_CATEGORIES) {
      expect(CATEGORY_COLOR[c], `цвет ${c}`).toMatch(/^#[0-9a-f]{6}$/i);
      expect(ICON_SHAPES[c as ItemCategory]?.length, `формы ${c}`).toBeGreaterThan(0);
    }
    // все ключи ICON_SHAPES — валидные категории
    expect(Object.keys(ICON_SHAPES).sort()).toEqual([...ITEM_CATEGORIES].sort());
  });
});
