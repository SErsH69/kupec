import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import {
  CATEGORY_COLOR,
  ICON_SHAPES,
  itemCategory,
  type IconShape,
  type ItemCategory,
} from '@kupec/core';

/** Отрисовка одного примитива иконки через react-native-svg. */
function Shape({ s, color }: { s: IconShape; color: string }) {
  const filled = 'f' in s && s.f;
  const fill = filled ? color : 'none';
  const stroke = filled ? 'none' : color;
  const common = { fill, stroke, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (s.k) {
    case 'p':
      return <Path d={s.d} {...common} />;
    case 'c':
      return <Circle cx={s.x} cy={s.y} r={s.r} {...common} />;
    case 'r':
      return <Rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx} {...common} />;
    case 'l':
      return <Line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} {...common} />;
  }
}

/**
 * Бренд-нейтральная SVG-иконка категории предмета (мобилка). Категория и
 * геометрия — из `@kupec/core`, как в вебе. Никаких чужих ассетов.
 */
export function ItemIcon({
  name,
  path,
  category,
  size = 18,
}: {
  name?: string;
  path?: string;
  category?: ItemCategory;
  size?: number;
}) {
  const cat = category ?? itemCategory(name, path);
  const color = CATEGORY_COLOR[cat];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {ICON_SHAPES[cat].map((s, i) => (
        <Shape key={i} s={s} color={color} />
      ))}
    </Svg>
  );
}
