'use client';

import { Fragment, useEffect, useState } from 'react';
import { APP_VERSION, SERVERS } from '@kupec/core';
import { useStore } from '../lib/store';
import { useAuth } from '../lib/auth';
import { TABS } from '../lib/tabs';

/** Вкладки для списка навигации (без скрытых, напр. Кабинета). */
const NAV_TABS = TABS.filter((t) => !t.hidden);
import { PATH_LABEL } from '../lib/labels';
import { track } from '../lib/analytics';
import { ImportDialog } from './ImportDialog';
import { AuthDialog } from './AuthDialog';
import { NotifyBell } from './NotifyBell';
import { Loading } from './ui';
import { CookieBanner } from './CookieBanner';
import { LegalDialog, type LegalTab } from './LegalDialog';
import { ChangelogDialog } from './ChangelogDialog';
import { Logo } from './Logo';

const SEEN_KEY = 'kupec.changelog.seen';

export function AppShell() {
  const { ready, server, setServer, importedPaths, loadServerRows, alertCount } = useStore();
  const { user, logout, api, profileName } = useAuth();
  // Имя аккаунта для сайдбара: заданное имя, иначе часть e-mail до @ (не весь адрес).
  const accountName = user ? profileName?.trim() || user.email.split('@')[0] || user.email : '';
  const [active, setActive] = useState('overview');
  const [importOpen, setImportOpen] = useState(false);

  // Запоминаем активную вкладку между перезагрузками.
  useEffect(() => {
    const saved = localStorage.getItem('kupec.tab');
    if (saved && TABS.some((t) => t.key === saved)) setActive(saved);
  }, []);

  // Навигация из карточек «с чего начать» и т.п.
  useEffect(() => {
    const h = (e: Event) => {
      const key = (e as CustomEvent<string>).detail;
      if (TABS.some((t) => t.key === key)) selectTab(key);
    };
    window.addEventListener('kupec:navtab', h);
    return () => window.removeEventListener('kupec:navtab', h);
  }, []);
  const [authOpen, setAuthOpen] = useState(false);
  const [legal, setLegal] = useState<LegalTab | null>(null);
  const [loadingSrv, setLoadingSrv] = useState(false);
  const [loadPct, setLoadPct] = useState<number | null>(null);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [seenVersion, setSeenVersion] = useState(APP_VERSION); // до гидрации не мигаем точкой

  useEffect(() => {
    try {
      setSeenVersion(localStorage.getItem(SEEN_KEY) ?? '');
    } catch {
      /* ignore */
    }
  }, []);

  const openChangelog = () => {
    setChangelogOpen(true);
    setSeenVersion(APP_VERSION);
    try {
      localStorage.setItem(SEEN_KEY, APP_VERSION);
    } catch {
      /* ignore */
    }
  };
  const hasNews = seenVersion !== APP_VERSION;

  const loadFromServer = async () => {
    setLoadingSrv(true);
    setLoadPct(0);
    try {
      // По разделам — чтобы показывать реальный процент опроса.
      const paths = await api.refreshPaths().then((r) => r.paths).catch(() => [
        'items',
        'vehicles',
        'houses',
        'apartments',
      ]);
      for (let i = 0; i < paths.length; i++) {
        await api.refreshPath(server, paths[i]!).catch(() => {});
        setLoadPct(Math.round(((i + 1) / paths.length) * 100));
      }
      const { rows } = await api.getMarket(server);
      loadServerRows(server, rows);
    } catch {
      // Фолбэк: единый refresh, затем то, что уже в БД.
      try {
        const { rows } = await api.refresh(server);
        loadServerRows(server, rows);
      } catch {
        try {
          const { rows } = await api.getMarket(server);
          loadServerRows(server, rows);
        } catch {
          /* ignore — сервер может быть недоступен */
        }
      }
    } finally {
      setLoadingSrv(false);
      setLoadPct(null);
    }
  };

  const selectTab = (key: string) => {
    setActive(key);
    try {
      localStorage.setItem('kupec.tab', key);
    } catch {
      /* ignore */
    }
    track('tab_view', { tab: key });
  };

  const tab = TABS.find((t) => t.key === active) ?? TABS[0]!;
  const hasData = importedPaths.length > 0;
  const showAuth = ready && tab.needsAuth && !user;
  const showEmpty = ready && !showAuth && tab.needsData && !hasData;

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar — закреплён на высоту экрана */}
      <aside className="hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-surface/60 p-4 md:flex">
        <div className="mb-6 flex items-center gap-2 px-2">
          <Logo size={26} />
          <span className="text-xl font-black tracking-tight">kupec</span>
          <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
            beta
          </span>
        </div>
        <nav className="flex flex-col gap-0.5">
          {NAV_TABS.map((t, i) => {
            // Разделитель перед первой личной вкладкой.
            const firstPersonal = t.group === 'personal' && NAV_TABS[i - 1]?.group !== 'personal';
            return (
              <Fragment key={t.key}>
                {firstPersonal && (
                  <div className="mt-3 mb-1 flex items-center gap-2 px-3">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted/70">
                      Личное
                    </span>
                    <span className="h-px flex-1 bg-line" />
                  </div>
                )}
                <button
                  onClick={() => selectTab(t.key)}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition ${
                    t.key === active ? 'bg-accent/15 font-medium text-txt' : 'text-muted hover:bg-surface-2 hover:text-txt'
                  }`}
                >
                  <span className="w-5 text-center">{t.icon}</span>
                  {t.label}
                  {t.key === 'fav' && alertCount > 0 && (
                    <span className="ml-auto rounded-full bg-green px-1.5 py-0.5 text-[10px] font-bold text-black">
                      {alertCount}
                    </span>
                  )}
                </button>
              </Fragment>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-2 pt-4">
          {user ? (
            <button
              onClick={() => selectTab('account')}
              title="Личный кабинет"
              className="flex items-center gap-2 rounded-lg border border-line bg-surface-2/40 px-2.5 py-2 text-left hover:bg-surface-2"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/20 text-sm font-bold text-accent">
                {accountName[0]?.toUpperCase()}
              </div>
              <span className="min-w-0 flex-1 truncate text-sm" title={user.email}>
                {accountName}
              </span>
              <span className="shrink-0 text-muted">⚙</span>
            </button>
          ) : (
            <button
              onClick={() => setAuthOpen(true)}
              className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white hover:opacity-90"
            >
              Войти
            </button>
          )}
          <button
            onClick={openChangelog}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-left text-xs text-muted hover:bg-surface-2 hover:text-txt"
          >
            <span>🎉</span>
            <span>Что нового</span>
            <span className="ml-auto rounded bg-surface-2 px-1.5 py-0.5 text-[10px] tabular-nums">
              v{APP_VERSION}
            </span>
            {hasNews && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-green" />}
          </button>
          <div className="px-1 text-[11px] leading-relaxed text-muted">
            Неофициальный инструмент. <span className="text-txt">Не является официальным сайтом или
            сервисом игрового проекта</span> и не связан с его разработчиками. Данные — из публичного API.
          </div>
          <div className="flex gap-2 px-1 text-[11px] text-muted">
            <button onClick={() => setLegal('privacy')} className="hover:text-txt hover:underline">
              Политика
            </button>
            <span>·</span>
            <button onClick={() => setLegal('terms')} className="hover:text-txt hover:underline">
              Соглашение
            </button>
          </div>
        </div>
      </aside>

      {/* Main — прокручивается независимо от сайдбара */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex items-center gap-3 border-b border-line px-4 py-3 md:px-6">
          <span className="md:hidden">
            <Logo size={24} />
          </span>
          <h1 className="flex items-center gap-2 text-lg font-semibold">{tab.label}</h1>
          <div className="ml-auto flex items-center gap-2">
            <select
              value={server}
              onChange={(e) => setServer(e.target.value)}
              className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm outline-none focus:border-accent"
            >
              {SERVERS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} · {s.name}
                </option>
              ))}
            </select>
            <NotifyBell />
            <button
              onClick={loadFromServer}
              disabled={loadingSrv}
              title="Загрузить актуальные данные с сервера kupec"
              className="rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-surface-2 disabled:opacity-50"
            >
              {loadingSrv ? `⏳ ${loadPct ?? 0}%` : '🔄 С сервера'}
            </button>
            <button
              onClick={() => setImportOpen(true)}
              className="rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-surface-2"
            >
              📥 Импорт
            </button>
            {/* Аккаунт — в топбаре только на мобильном (на десктопе он в сайдбаре внизу) */}
            {user ? (
              <button
                onClick={logout}
                className="rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-surface-2 md:hidden"
              >
                Выйти
              </button>
            ) : (
              <button
                onClick={() => setAuthOpen(true)}
                className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90 md:hidden"
              >
                Войти
              </button>
            )}
          </div>
        </header>

        {importedPaths.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-line/60 px-4 py-2 text-xs text-muted md:px-6">
            Загружено:
            {importedPaths.map((p) => (
              <span key={p} className="rounded bg-surface-2 px-1.5 py-0.5">
                {PATH_LABEL[p] ?? p}
              </span>
            ))}
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {!ready ? (
            <Loading />
          ) : showAuth ? (
            tab.Promo ? (
              <tab.Promo onLogin={() => setAuthOpen(true)} />
            ) : (
              <AuthRequired onLogin={() => setAuthOpen(true)} />
            )
          ) : showEmpty ? (
            <EmptyState onImport={() => setImportOpen(true)} />
          ) : (
            <tab.Component />
          )}
        </main>
      </div>

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />
      <AuthDialog open={authOpen} onClose={() => setAuthOpen(false)} />
      <LegalDialog open={legal != null} tab={legal ?? 'privacy'} onClose={() => setLegal(null)} />
      <ChangelogDialog open={changelogOpen} onClose={() => setChangelogOpen(false)} />
      <CookieBanner />
    </div>
  );
}

function AuthRequired({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="mx-auto max-w-md rounded-[var(--radius-xl)] border border-dashed border-line p-10 text-center">
      <div className="text-4xl">🔐</div>
      <h2 className="mt-3 text-lg font-semibold">Войдите в аккаунт</h2>
      <p className="mt-1 text-sm text-muted">
        Журнал сделок индивидуален для каждого игрока и хранится в аккаунте — войди или
        зарегистрируйся, чтобы вести его и синхронизировать между устройствами.
      </p>
      <button
        onClick={onLogin}
        className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
      >
        Войти / Регистрация
      </button>
    </div>
  );
}

function EmptyState({ onImport }: { onImport: () => void }) {
  return (
    <div className="mx-auto max-w-md rounded-[var(--radius-xl)] border border-dashed border-line p-10 text-center">
      <div className="text-4xl">📥</div>
      <h2 className="mt-3 text-lg font-semibold">Нет данных маркета</h2>
      <p className="mt-1 text-sm text-muted">
        Импортируй JSON из публичного API Majestic — и здесь появятся расчёты выгоды.
      </p>
      <button
        onClick={onImport}
        className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
      >
        Импортировать данные
      </button>
    </div>
  );
}
