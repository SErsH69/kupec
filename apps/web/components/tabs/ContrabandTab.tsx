'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  contrabandLoot,
  contrabandSections,
  nextSpawn,
  nf,
  money,
  type ContrabandCategory,
  type ContrabandLoot,
} from '@kupec/core';
import { useStore } from '../../lib/store';
import { Badge, Card, DataTable, type Column } from '../ui';

const CAT_LABEL: Record<ContrabandCategory, string> = {
  industrial: 'Промышленные',
  mechanical: 'Механические',
  chemical: 'Химические',
};
const CAT_TONE: Record<ContrabandCategory, 'accent' | 'amber' | 'green'> = {
  industrial: 'amber',
  mechanical: 'accent',
  chemical: 'green',
};

/** Текущая минута суток по Москве (расписание спавна — в игровом/МСК времени). */
function nowMskMinutes(): number {
  const parts = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Moscow',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return h * 60 + m;
}

function fmtIn(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h} ч ${m} мин` : `${m} мин`;
}

const columns: Column<ContrabandLoot>[] = [
  { key: 'title', header: 'Предмет', sortVal: (r) => r.title, render: (r) => r.title },
  {
    key: 'category',
    header: 'Категория',
    sortVal: (r) => r.category,
    render: (r) => <Badge tone={CAT_TONE[r.category]}>{CAT_LABEL[r.category]}</Badge>,
  },
  {
    key: 'avg',
    header: 'Рынок ~',
    align: 'right',
    sortVal: (r) => r.avg ?? -1,
    render: (r) =>
      r.avg == null ? (
        <span className="text-muted">нет на рынке</span>
      ) : (
        <span>
          {money(r.avg)}
          <span className="ml-1.5 text-[11px] text-muted">{nf(r.perDay)}/день</span>
        </span>
      ),
  },
];

export function ContrabandTab() {
  const { rows } = useStore();
  const sections = contrabandSections();
  const [kind, setKind] = useState(sections[0]?.kind ?? 'stash');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<ContrabandCategory | '*'>('*');
  const [nowMin, setNowMin] = useState(0);

  // Тикаем раз в 30с, чтобы обратный отсчёт до спавна не застывал.
  useEffect(() => {
    const t = () => setNowMin(nowMskMinutes());
    t();
    const id = setInterval(t, 30_000);
    return () => clearInterval(id);
  }, []);

  const section = useMemo(() => sections.find((s) => s.kind === kind) ?? sections[0]!, [sections, kind]);
  const loot = useMemo(() => contrabandLoot(section, rows), [section, rows]);
  const hasMarket = useMemo(() => rows.some((r) => r._path === 'items'), [rows]);

  const data = useMemo(() => {
    const ql = q.toLowerCase().trim();
    return loot.filter(
      (r) => (cat === '*' || r.category === cat) && (!ql || r.title.toLowerCase().includes(ql)),
    );
  }, [loot, q, cat]);

  const cats: ContrabandCategory[] = ['industrial', 'mechanical', 'chemical'];

  return (
    <div className="flex flex-col gap-4">
      <Card className="border-accent/30 bg-accent/5 p-3 text-xs leading-relaxed text-muted">
        Контрабанда: <b className="text-txt">схрон</b> и <b className="text-txt">поставка</b> спавнятся
        по зонам и расписанию (ниже), а найденные предметы продаёшь на рынке. Список предметов —
        справочник (снимок Fletcher Wiki), <b className="text-txt">цены — из живого рынка</b>:
        сортировка «дороже сверху» отвечает на вопрос «что выгоднее вынести». Расписание — в игровом
        времени (МСК).
      </Card>

      {/* Переключатель раздела */}
      <div className="flex flex-wrap gap-2">
        {sections.map((s) => (
          <button
            key={s.kind}
            onClick={() => setKind(s.kind)}
            className={`rounded-lg px-3 py-1.5 text-sm transition ${
              s.kind === kind
                ? 'bg-accent/15 font-semibold text-accent-2'
                : 'border border-line text-muted hover:bg-surface-2 hover:text-txt'
            }`}
          >
            {s.title}
          </button>
        ))}
      </div>

      {/* Зоны спавна + обратный отсчёт */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {section.groups.map((g) => {
          const ns = nextSpawn(g.spawnTimes, nowMin);
          return (
            <Card key={g.title} className="p-3">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-txt">{g.title}</h3>
                {ns && (
                  <span className="text-[11px] text-muted">
                    в <b className="text-accent-2">{ns.at}</b> · через {fmtIn(ns.inMin)}
                  </span>
                )}
              </div>
              {g.subtitle && <div className="mb-1 text-[11px] text-muted">{g.subtitle}</div>}
              <div className="mb-2 text-[11px] text-muted">
                {g.spawnTimes.join(' · ')}
              </div>
              <ul className="flex flex-col gap-1">
                {g.locations.map((l) => (
                  <li key={l.name} className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate">{l.name}</span>
                    {l.type && (
                      <Badge tone={CAT_TONE[l.type]}>{CAT_LABEL[l.type]}</Badge>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
      {section.nightNote && (
        <div className="rounded-lg border border-amber/30 bg-amber/5 px-4 py-2 text-xs text-muted">
          🌙 {section.nightNote}
        </div>
      )}

      {/* Лут × рынок */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Поиск предмета…"
          className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm outline-none focus:border-accent"
        />
        <button
          onClick={() => setCat('*')}
          className={`rounded-lg px-3 py-1.5 text-sm transition ${
            cat === '*' ? 'bg-accent/15 font-semibold text-accent-2' : 'border border-line text-muted hover:bg-surface-2 hover:text-txt'
          }`}
        >
          Все
        </button>
        {cats.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`rounded-lg px-3 py-1.5 text-sm transition ${
              cat === c ? 'bg-accent/15 font-semibold text-accent-2' : 'border border-line text-muted hover:bg-surface-2 hover:text-txt'
            }`}
          >
            {CAT_LABEL[c]}
          </button>
        ))}
        <span className="text-sm text-muted">{data.length} предметов</span>
      </div>

      {!hasMarket && (
        <div className="rounded-lg border border-amber/30 bg-amber/5 px-4 py-2.5 text-xs text-muted">
          Загрузи рынок (кнопка «С сервера» или «Импорт») — колонка «Рынок» заполнится, и список
          отсортируется по выгоде.
        </div>
      )}

      <Card>
        <DataTable
          columns={columns}
          data={data}
          defaultSort={{ key: 'avg', dir: -1 }}
          rowKey={(r) => `${r.category}:${r.id}`}
        />
      </Card>
    </div>
  );
}
