import {
  CATEGORY_COLOR,
  ICON_SHAPES,
  itemCategory,
  type IconShape,
  type ItemCategory,
} from '@kupec/core';

/** Отрисовка одного примитива иконки в web-SVG. */
function Shape({ s, color }: { s: IconShape; color: string }) {
  const filled = 'f' in s && s.f;
  const fill = filled ? color : 'none';
  const stroke = filled ? 'none' : color;
  const common = { fill, stroke, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (s.k) {
    case 'p':
      return <path d={s.d} {...common} />;
    case 'c':
      return <circle cx={s.x} cy={s.y} r={s.r} {...common} />;
    case 'r':
      return <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx} {...common} />;
    case 'l':
      return <line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} {...common} />;
  }
}

/**
 * Бренд-нейтральная SVG-иконка категории предмета. Категория берётся из
 * `@kupec/core` (`itemCategory`), геометрия — из `ICON_SHAPES`. Никаких
 * чужих ассетов: всё рисуется векторно, цвет — подсказка категории.
 */
export function ItemIcon({
  name,
  path,
  category,
  size = 18,
  className = '',
  title,
}: {
  name?: string;
  path?: string;
  /** Явная категория — если уже посчитана. Иначе выводится из name/path. */
  category?: ItemCategory;
  size?: number;
  className?: string;
  title?: string;
}) {
  const cat = category ?? itemCategory(name, path);
  const color = CATEGORY_COLOR[cat];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      role="img"
      aria-label={title ?? cat}
      xmlns="http://www.w3.org/2000/svg"
    >
      {title ? <title>{title}</title> : null}
      {ICON_SHAPES[cat].map((s, i) => (
        <Shape key={i} s={s} color={color} />
      ))}
    </svg>
  );
}
