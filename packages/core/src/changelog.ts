/**
 * История версий продукта («Что нового») — общая для веба и мобилки.
 * Не игровые данные; чистый контент. Новые релизы добавляй СВЕРХУ.
 * `APP_VERSION` = версия самого свежего релиза (верх списка).
 */

export type ChangeType = 'added' | 'improved' | 'fixed';

export interface ChangeItem {
  type: ChangeType;
  text: string;
}

export interface Release {
  version: string;
  /** Дата релиза, ДД.ММ.ГГГГ. */
  date: string;
  /** Короткий заголовок релиза. */
  title: string;
  changes: ChangeItem[];
}

export const CHANGELOG: Release[] = [
  {
    version: '0.9.0',
    date: '27.07.2026',
    title: 'Аналитика и недвижимость',
    changes: [
      { type: 'added', text: '📊 Аналитика журнала: что приносит больше денег, крафт vs перекуп, прибыль по неделям.' },
      { type: 'added', text: '🏠 Недвижимость: сортировка по гаражу/складу/подселению/роялти и признак «👪 семья».' },
      { type: 'improved', text: 'Журнал: статусы цветом (в продаже / продано / заполни), поиск и фильтры со счётчиками.' },
      { type: 'improved', text: 'Журнал: суммы «в продаже» и «продано» прямо на фильтрах; поле выручки убрано (считается само).' },
      { type: 'improved', text: 'Гос-цены и RL авто теперь и в мобилке — в разделе «Ещё».' },
    ],
  },
  {
    version: '0.8.0',
    date: '22.07.2026',
    title: 'Инструменты заработка',
    changes: [
      { type: 'added', text: '🏛️ Гос-цены: где скупщику (НПС) сдать выгоднее рынка, а где купить у НПС дешевле рынка.' },
      { type: 'added', text: '🚗 RL авто: навар на перекупе тачек (купить у государства → продать на рынке).' },
      { type: 'added', text: '🌾 «Что фармить» по занятиям + куда сдавать выгоднее: рынок или скупщик.' },
      { type: 'added', text: '🔧 Прокачка дома в «Целях»: материалы по уровням и взносы за уровни.' },
    ],
  },
  {
    version: '0.7.0',
    date: '15.07.2026',
    title: 'Личные функции',
    changes: [
      { type: 'added', text: '🎯 Цели — проекты прокачки: где брать материалы дешевле, рынок или крафт.' },
      { type: 'added', text: '📒 Журнал сделок с P&L и ROI; общий журнал для семьи/банды.' },
      { type: 'added', text: '🔔 Уведомления о ценах: браузер + Telegram/Discord.' },
      { type: 'added', text: '📈 История цен глубже 30-дневного окна API.' },
    ],
  },
];

/** Версия самого свежего релиза. */
export const APP_VERSION = CHANGELOG[0]!.version;

export const CHANGE_META: Record<ChangeType, { label: string; icon: string }> = {
  added: { label: 'Добавлено', icon: '🆕' },
  improved: { label: 'Улучшено', icon: '⚡' },
  fixed: { label: 'Исправлено', icon: '🐛' },
};
