/**
 * История версий продукта («Что нового») — общая для веба и мобилки.
 * Данные — в `data/changelog.json`, правь их через `scripts/changelog.mjs`
 * (add / release), не руками. Новые релизы оказываются СВЕРХУ.
 */

import changelogJson from './data/changelog.json';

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

interface ChangelogData {
  unreleased: ChangeItem[];
  releases: Release[];
}

const data = changelogJson as unknown as ChangelogData;

/** Опубликованные релизы, новые сверху. */
export const CHANGELOG: Release[] = data.releases;

/** Изменения, ещё не вошедшие в релиз («в разработке»). */
export const UNRELEASED: ChangeItem[] = data.unreleased ?? [];

/** Версия самого свежего опубликованного релиза. */
export const APP_VERSION = CHANGELOG[0]?.version ?? '0.0.0';

export const CHANGE_META: Record<ChangeType, { label: string; icon: string }> = {
  added: { label: 'Добавлено', icon: '🆕' },
  improved: { label: 'Улучшено', icon: '⚡' },
  fixed: { label: 'Исправлено', icon: '🐛' },
};
