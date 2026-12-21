import { Hono, type Context, type Next } from 'hono';
import { cors } from 'hono/cors';
import { computeMovers, enrich, isServerId, SERVERS, type MarketPath } from '@kupec/core';
import {
  addTrade,
  closeTrade,
  createGroup,
  createUser,
  deleteTrade,
  listGoals,
  upsertGoal,
  deleteGoal,
  moversPrices,
  findUserByEmail,
  findUserById,
  getSettings,
  groupMembers,
  itemHistory,
  joinGroup,
  latestRows,
  leaveGroup,
  listGroupTrades,
  listTrades,
  myGroup,
  type GroupRow,
  updatePasswordHash,
  updateSettings,
  updateTrade,
  type Sql,
} from '@kupec/db';
import { MajesticClient, pollPath } from '@kupec/poller';
import { hashPassword, signToken, verifyPassword, verifyToken } from './auth';

type Env = { Variables: { userId: string } };

/** Разделы для опроса «по запросу». Общий клиент — чтобы рейт-лимит 5/60с был единым. */
const REFRESH_PATHS: MarketPath[] = (process.env.REFRESH_PATHS?.split(',') as MarketPath[]) ?? [
  'items',
  'vehicles',
  'houses',
  'apartments',
];
const majestic = new MajesticClient();

/** Собрать Hono-приложение поверх подключения к БД (для тестов — с мок-совместимым sql). */
export function createApp(sql: Sql) {
  const app = new Hono<Env>();
  app.use('*', cors());

  app.get('/health', (c) => c.json({ ok: true }));
  app.get('/v1/servers', (c) => c.json(SERVERS));

  // Рынок: последние строки (enrich из core — perDay/turnover/…).
  app.get('/v1/market/:server', async (c) => {
    const rows = (await latestRows(sql, c.req.param('server'))).map(enrich);
    return c.json({ server: c.req.param('server'), rows });
  });
  app.get('/v1/market/:server/:path', async (c) => {
    const rows = (await latestRows(sql, c.req.param('server'), c.req.param('path') as MarketPath)).map(enrich);
    return c.json({ server: c.req.param('server'), path: c.req.param('path'), rows });
  });

  // Движения цен (подорожало/подешевело) из накопленной истории — работает сразу,
  // не требует 2 ручных импортов, как клиентские снимки.
  app.get('/v1/movers/:server', async (c) => {
    const server = c.req.param('server');
    if (!isServerId(server)) return c.json({ error: 'неизвестный сервер' }, 400);
    const days = Math.min(90, Math.max(1, Number(c.req.query('days')) || 14));
    const price = await moversPrices(sql, server, days);
    const prev: Record<string, number> = {};
    const cur: Record<string, number> = {};
    for (const r of price) {
      const k = `${r.path}:${r.item_id}`;
      if (r.prev > 0) prev[k] = Number(r.prev);
      if (r.cur > 0) cur[k] = Number(r.cur);
    }
    const { up, down } = computeMovers([
      { d: 'prev', p: prev },
      { d: 'cur', p: cur },
    ]);
    return c.json({ up, down });
  });

  // История цены предмета из наших снимков — окна 30 дней публичного API тут нет.
  app.get('/v1/history/:server/:path/:id', async (c) => {
    const points = await itemHistory(
      sql,
      c.req.param('server'),
      c.req.param('path'),
      c.req.param('id'),
    );
    return c.json({ points });
  });

  // Опросить сервер вживую (публичный API Majestic → БД), вернуть свежие строки.
  // Позволяет выбрать любой сервер в UI и получить его данные по запросу.
  app.post('/v1/refresh/:server', async (c) => {
    const server = c.req.param('server');
    if (!isServerId(server)) return c.json({ error: 'неизвестный сервер' }, 400);
    const results = await Promise.all(
      REFRESH_PATHS.map((path) => pollPath(sql, majestic, server, path)),
    );
    const failed = results.filter((r) => !r.ok);
    const rows = (await latestRows(sql, server)).map(enrich);
    return c.json({ server, rows, polled: results.length - failed.length, failed: failed.length });
  });

  // Список разделов опроса — чтобы клиент знал, сколько шагов (для прогресса).
  app.get('/v1/refresh-paths', (c) => c.json({ paths: REFRESH_PATHS }));

  // Опросить ОДИН раздел — клиент вызывает по очереди и показывает процент.
  app.post('/v1/refresh/:server/:path', async (c) => {
    const server = c.req.param('server');
    const path = c.req.param('path') as MarketPath;
    if (!isServerId(server)) return c.json({ error: 'неизвестный сервер' }, 400);
    if (!REFRESH_PATHS.includes(path)) return c.json({ error: 'неизвестный раздел' }, 400);
    const r = await pollPath(sql, majestic, server, path);
    return c.json({ server, path, ok: r.ok });
  });

  // --- авторизация ---
  app.post('/v1/auth/register', async (c) => {
    const { email, password } = await c.req.json().catch(() => ({}));
    if (!validEmail(email) || !validPassword(password))
      return c.json({ error: 'email и пароль (≥6 символов) обязательны' }, 400);
    if (await findUserByEmail(sql, email)) return c.json({ error: 'email уже занят' }, 409);
    const user = await createUser(sql, email, await hashPassword(password));
    return c.json({ token: await signToken(user.id), user: { id: user.id, email: user.email } });
  });

  app.post('/v1/auth/login', async (c) => {
    const { email, password } = await c.req.json().catch(() => ({}));
    if (!validEmail(email) || !validPassword(password)) return c.json({ error: 'неверные данные' }, 400);
    const user = await findUserByEmail(sql, email);
    if (!user || !(await verifyPassword(password, user.password_hash)))
      return c.json({ error: 'неверный email или пароль' }, 401);
    return c.json({ token: await signToken(user.id), user: { id: user.id, email: user.email } });
  });

  // --- защищённые: журнал сделок ---
  const auth = async (c: Context<Env>, next: Next) => {
    const header = c.req.header('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const userId = token ? await verifyToken(token) : null;
    if (!userId) return c.json({ error: 'unauthorized' }, 401);
    c.set('userId', userId);
    await next();
    return;
  };

  // Настройки аккаунта (имя и т.п.).
  app.get('/v1/settings', auth, async (c) => c.json({ settings: await getSettings(sql, c.get('userId')) }));
  app.patch('/v1/settings', auth, async (c) => {
    const patch = await c.req.json().catch(() => ({}));
    if (patch == null || typeof patch !== 'object') return c.json({ error: 'ожидается объект' }, 400);
    return c.json({ settings: await updateSettings(sql, c.get('userId'), patch) });
  });

  // Смена пароля (нужен текущий).
  app.post('/v1/auth/password', auth, async (c) => {
    const { currentPassword, newPassword } = await c.req.json().catch(() => ({}));
    if (!validPassword(newPassword)) return c.json({ error: 'новый пароль — минимум 6 символов' }, 400);
    const user = await findUserById(sql, c.get('userId'));
    if (!user || !(await verifyPassword(currentPassword, user.password_hash)))
      return c.json({ error: 'текущий пароль неверный' }, 401);
    await updatePasswordHash(sql, user.id, await hashPassword(newPassword));
    return c.json({ ok: true });
  });

  app.get('/v1/trades', auth, async (c) => c.json({ trades: await listTrades(sql, c.get('userId')) }));

  app.post('/v1/trades', auth, async (c) => {
    const b = await c.req.json().catch(() => ({}));
    const okCost = b.kind === 'craft' ? b.materials > 0 || b.buy >= 0 : b.buy > 0;
    if (!b.item || !(b.qty > 0) || !okCost) return c.json({ error: 'item, qty и стоимость обязательны' }, 400);
    const trade = await addTrade(sql, c.get('userId'), b);
    return c.json({ trade });
  });

  app.patch('/v1/trades/:id', auth, async (c) => {
    const patch = await c.req.json().catch(() => ({}));
    const trade = await updateTrade(sql, c.get('userId'), c.req.param('id')!, patch);
    if (!trade) return c.json({ error: 'не найдено' }, 404);
    return c.json({ trade });
  });

  app.post('/v1/trades/:id/close', auth, async (c) => {
    const { sell } = await c.req.json().catch(() => ({}));
    if (!(sell > 0)) return c.json({ error: 'sell обязателен' }, 400);
    await closeTrade(sql, c.get('userId'), c.req.param('id')!, sell);
    return c.json({ ok: true });
  });

  app.delete('/v1/trades/:id', auth, async (c) => {
    await deleteTrade(sql, c.get('userId'), c.req.param('id')!);
    return c.json({ ok: true });
  });

  // --- цели (проекты прокачки) ---
  app.get('/v1/goals', auth, async (c) => c.json({ goals: await listGoals(sql, c.get('userId')) }));

  app.put('/v1/goals/:id', auth, async (c) => {
    const goal = await c.req.json().catch(() => null);
    if (!goal || typeof goal !== 'object') return c.json({ error: 'ожидается объект цели' }, 400);
    await upsertGoal(sql, c.get('userId'), c.req.param('id')!, goal);
    return c.json({ ok: true });
  });

  app.delete('/v1/goals/:id', auth, async (c) => {
    await deleteGoal(sql, c.get('userId'), c.req.param('id')!);
    return c.json({ ok: true });
  });

  // --- группа (общий журнал семьи/банды) ---

  app.get('/v1/group', auth, async (c) => {
    const group = await myGroup(sql, c.get('userId'));
    if (!group) return c.json({ group: null, members: [] });
    return c.json({ group: toGroup(group), members: await groupMembers(sql, group.id) });
  });

  app.post('/v1/group', auth, async (c) => {
    const { name } = await c.req.json().catch(() => ({}));
    if (typeof name !== 'string' || !name.trim()) return c.json({ error: 'название обязательно' }, 400);
    if (await myGroup(sql, c.get('userId'))) return c.json({ error: 'ты уже в группе' }, 409);
    const group = await createGroup(sql, c.get('userId'), name.trim());
    return c.json({ group: toGroup(group), members: await groupMembers(sql, group.id) });
  });

  app.post('/v1/group/join', auth, async (c) => {
    const { code } = await c.req.json().catch(() => ({}));
    if (typeof code !== 'string' || !code.trim()) return c.json({ error: 'код обязателен' }, 400);
    const group = await joinGroup(sql, c.get('userId'), code);
    if (!group) return c.json({ error: 'группа с таким кодом не найдена' }, 404);
    return c.json({ group: toGroup(group), members: await groupMembers(sql, group.id) });
  });

  app.post('/v1/group/leave', auth, async (c) => {
    const group = await myGroup(sql, c.get('userId'));
    if (group) await leaveGroup(sql, c.get('userId'), group.id);
    return c.json({ ok: true });
  });

  // Общий журнал: сделки всех участников (правит каждый только свои).
  app.get('/v1/group/trades', auth, async (c) => {
    const group = await myGroup(sql, c.get('userId'));
    if (!group) return c.json({ trades: [] });
    return c.json({ trades: await listGroupTrades(sql, group.id) });
  });

  app.post('/v1/group/trades', auth, async (c) => {
    const group = await myGroup(sql, c.get('userId'));
    if (!group) return c.json({ error: 'ты не в группе' }, 400);
    const b = await c.req.json().catch(() => ({}));
    const okCost = b.kind === 'craft' ? b.materials > 0 || b.buy >= 0 : b.buy > 0;
    if (!b.item || !(b.qty > 0) || !okCost) return c.json({ error: 'item, qty и стоимость обязательны' }, 400);
    const trade = await addTrade(sql, c.get('userId'), { ...b, groupId: group.id });
    return c.json({ trade });
  });

  return app;
}

/** Группа наружу — camelCase, без owner_id в сыром виде. */
function toGroup(g: GroupRow) {
  return { id: g.id, name: g.name, inviteCode: g.invite_code, ownerId: g.owner_id };
}

function validEmail(v: unknown): v is string {
  return typeof v === 'string' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
}
function validPassword(v: unknown): v is string {
  return typeof v === 'string' && v.length >= 6;
}
