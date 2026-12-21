import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  targetHit,
  type Goal,
  type GoalFee,
  type GoalHouse,
  type GoalItem,
  type MarketRow,
  type PriceTarget,
} from '@kupec/core';
import { useAuth } from './auth';

/** Ключ позиции проекта: одинаковый материал в разных разделах — разные строки. */
export function itemKey(i: { name: string; section?: string }): string {
  return `${(i.section ?? '').toLowerCase()}|${i.name.trim().toLowerCase()}`;
}

/** Стабильный ключ товара для избранного/целей. */
export function rowKey(r: Pick<MarketRow, 'id' | '_path'>): string {
  return `${r._path ?? ''}:${r.id}`;
}

interface MarketContextValue {
  server: string;
  rows: MarketRow[];
  items: MarketRow[];
  loading: boolean;
  /** Процент загрузки при опросе сервера (0–100), либо null. */
  loadPct: number | null;
  error: string | null;
  loaded: boolean;
  load: () => Promise<void>;
  // избранное + цели
  isFav: (key: string) => boolean;
  toggleFav: (key: string) => void;
  favRows: MarketRow[];
  getTarget: (key: string) => PriceTarget | undefined;
  setTarget: (key: string, target: PriceTarget | null) => void;
  alertCount: number;
  // проекты прокачки («Цели»)
  goals: Goal[];
  addGoal: (name: string) => void;
  /** Создать проект сразу со списком материалов (из плана прокачки дома). */
  addGoalWithItems: (name: string, items: GoalItem[], fees?: GoalFee[], house?: GoalHouse) => void;
  setGoalBuyPrice: (id: string, price: number | undefined) => void;
  setGoalHouse: (id: string, house: GoalHouse) => void;
  removeGoal: (id: string) => void;
  setGoalItem: (id: string, item: GoalItem) => void;
  removeGoalItem: (id: string, name: string, section?: string) => void;
  toggleGoalFee: (id: string, section: string) => void;
}

const MarketContext = createContext<MarketContextValue | null>(null);

const SERVER = 'RU17';
const MARKET_KEY = 'kupec.market.v1';
const FAV_KEY = 'kupec.favorites.v1';
const GOALS_KEY = 'kupec.goals.v1';

export function MarketProvider({ children }: { children: ReactNode }) {
  const { api, user } = useAuth();
  const [rows, setRows] = useState<MarketRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadPct, setLoadPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [targets, setTargets] = useState<Record<string, PriceTarget>>({});
  const [favReady, setFavReady] = useState(false);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [goalsReady, setGoalsReady] = useState(false);

  // Гидрация рынка и избранного из AsyncStorage.
  useEffect(() => {
    AsyncStorage.getItem(MARKET_KEY)
      .then((raw) => {
        if (raw) {
          const parsed: MarketRow[] = JSON.parse(raw);
          if (parsed.length) {
            setRows(parsed);
            setLoaded(true);
          }
        }
      })
      .catch(() => {});
    AsyncStorage.getItem(FAV_KEY)
      .then((raw) => {
        if (raw) {
          const f = JSON.parse(raw);
          setFavorites(f.favorites ?? []);
          setTargets(f.targets ?? {});
        }
      })
      .catch(() => {})
      .finally(() => setFavReady(true));
    AsyncStorage.getItem(GOALS_KEY)
      .then((raw) => raw && setGoals(JSON.parse(raw)))
      .catch(() => {})
      .finally(() => setGoalsReady(true));
  }, []);

  // Персист избранного/целей.
  useEffect(() => {
    if (!favReady) return;
    AsyncStorage.setItem(FAV_KEY, JSON.stringify({ favorites, targets })).catch(() => {});
  }, [favorites, targets, favReady]);

  // Персист проектов.
  useEffect(() => {
    if (!goalsReady) return;
    AsyncStorage.setItem(GOALS_KEY, JSON.stringify(goals)).catch(() => {});
  }, [goals, goalsReady]);

  // Синхрон Целей с аккаунтом (как журнал).
  const goalsSynced = useRef(false);
  const lastGoals = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    if (!user) {
      goalsSynced.current = false;
      lastGoals.current = new Map();
      return;
    }
    let alive = true;
    api
      .listGoals()
      .then((accountGoals) => {
        if (!alive) return;
        setGoals((prev) => {
          const accIds = new Set(accountGoals.map((g) => g.id));
          const localOnly = prev.filter((g) => !accIds.has(g.id));
          localOnly.forEach((g) => api.saveGoal(g).catch(() => {}));
          const merged = [...accountGoals, ...localOnly];
          lastGoals.current = new Map(merged.map((g) => [g.id, JSON.stringify(g)]));
          goalsSynced.current = true;
          return merged;
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user, api]);

  useEffect(() => {
    if (!goalsSynced.current) return;
    const cur = new Map(goals.map((g) => [g.id, JSON.stringify(g)]));
    for (const [id, json] of cur) {
      if (lastGoals.current.get(id) !== json) api.saveGoal(JSON.parse(json)).catch(() => {});
    }
    for (const id of lastGoals.current.keys()) {
      if (!cur.has(id)) api.deleteGoal(id).catch(() => {});
    }
    lastGoals.current = cur;
  }, [goals, api]);

  const addGoal = useCallback((name: string) => {
    setGoals((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.round(Math.random() * 1e6)}`,
        name: name.trim() || 'Проект',
        items: [],
        createdAt: Date.now(),
      },
    ]);
  }, []);

  const addGoalWithItems = useCallback(
    (name: string, items: GoalItem[], fees?: GoalFee[], house?: GoalHouse) => {
      setGoals((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.round(Math.random() * 1e6)}`,
          name: name.trim() || 'Проект',
          items,
          fees,
          house,
          createdAt: Date.now(),
        },
      ]);
    },
    [],
  );

  const setGoalBuyPrice = useCallback((id: string, price: number | undefined) => {
    setGoals((prev) =>
      prev.map((g) => (g.id === id && g.house ? { ...g, house: { ...g.house, buyPrice: price } } : g)),
    );
  }, []);

  const setGoalHouse = useCallback((id: string, house: GoalHouse) => {
    setGoals((prev) => prev.map((g) => (g.id === id && !g.house ? { ...g, house } : g)));
  }, []);

  const removeGoal = useCallback((id: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== id));
  }, []);

  const setGoalItem = useCallback((id: string, item: GoalItem) => {
    setGoals((prev) =>
      prev.map((g) => {
        if (g.id !== id) return g;
        const key = itemKey(item);
        const has = g.items.some((i) => itemKey(i) === key);
        return {
          ...g,
          items: has ? g.items.map((i) => (itemKey(i) === key ? { ...i, ...item } : i)) : [...g.items, item],
        };
      }),
    );
  }, []);

  const removeGoalItem = useCallback((id: string, name: string, section?: string) => {
    const key = itemKey({ name, section });
    setGoals((prev) =>
      prev.map((g) => (g.id === id ? { ...g, items: g.items.filter((i) => itemKey(i) !== key) } : g)),
    );
  }, []);

  const toggleGoalFee = useCallback((id: string, section: string) => {
    setGoals((prev) =>
      prev.map((g) =>
        g.id === id
          ? { ...g, fees: (g.fees ?? []).map((f) => (f.section === section ? { ...f, paid: !f.paid } : f)) }
          : g,
      ),
    );
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setLoadPct(0);
    try {
      // По разделам — чтобы показывать реальный процент опроса.
      const paths = await api
        .refreshPaths()
        .then((r) => r.paths)
        .catch(() => ['items', 'vehicles', 'houses', 'apartments']);
      for (let i = 0; i < paths.length; i++) {
        await api.refreshPath(SERVER, paths[i]!).catch(() => {});
        setLoadPct(Math.round(((i + 1) / paths.length) * 100));
      }
      const r = await api.getMarket(SERVER);
      setRows(r.rows);
      setLoaded(true);
      AsyncStorage.setItem(MARKET_KEY, JSON.stringify(r.rows)).catch(() => {});
    } catch {
      // Фолбэк: единый refresh.
      try {
        const r = await api.refresh(SERVER).catch(() => api.getMarket(SERVER));
        setRows(r.rows);
        setLoaded(true);
        AsyncStorage.setItem(MARKET_KEY, JSON.stringify(r.rows)).catch(() => {});
      } catch {
        setError('Не удалось загрузить. Запущен ли API?');
      }
    } finally {
      setLoading(false);
      setLoadPct(null);
    }
  }, [api]);

  const items = useMemo(() => rows.filter((r) => r._path === 'items'), [rows]);

  const favSet = useMemo(() => new Set(favorites), [favorites]);
  const isFav = useCallback((key: string) => favSet.has(key), [favSet]);
  const toggleFav = useCallback((key: string) => {
    setFavorites((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }, []);
  const getTarget = useCallback((key: string) => targets[key], [targets]);
  const setTarget = useCallback((key: string, target: PriceTarget | null) => {
    setTargets((prev) => {
      const next = { ...prev };
      if (target && target.price > 0) next[key] = target;
      else delete next[key];
      return next;
    });
  }, []);

  const favRows = useMemo(() => rows.filter((r) => favSet.has(rowKey(r))), [rows, favSet]);
  const alertCount = useMemo(
    () => favRows.filter((r) => { const t = targets[rowKey(r)]; return t && targetHit(r, t); }).length,
    [favRows, targets],
  );

  return (
    <MarketContext.Provider
      value={{
        server: SERVER,
        rows,
        items,
        loading,
        loadPct,
        error,
        loaded,
        load,
        isFav,
        toggleFav,
        favRows,
        getTarget,
        setTarget,
        alertCount,
        goals,
        addGoal,
        addGoalWithItems,
        setGoalBuyPrice,
        setGoalHouse,
        removeGoal,
        setGoalItem,
        removeGoalItem,
        toggleGoalFee,
      }}
    >
      {children}
    </MarketContext.Provider>
  );
}

export function useMarket(): MarketContextValue {
  const ctx = useContext(MarketContext);
  if (!ctx) throw new Error('useMarket must be used within MarketProvider');
  return ctx;
}
