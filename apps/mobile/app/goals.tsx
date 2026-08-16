import { useEffect, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  computeGoal,
  deriveGoalHouse,
  findRealty,
  houseLevelStates,
  houseResale,
  maxLevel,
  mergePlans,
  money,
  REALTIES,
  upgradePlan,
  UPGRADE_LABEL,
  type Goal,
  type GoalHouse,
  type GoalItemResult,
  type UpgradeKind,
} from '@kupec/core';
import { useMarket } from '../lib/market';
import { useAuth } from '../lib/auth';
import { FeaturePromo, GoalsMock } from '../components/FeaturePromo';
import { theme } from '../lib/theme';

/**
 * Цели: проекты прокачки. Что нужно, сколько уже есть, где брать дешевле
 * (рынок или крафт) и сколько осталось вложить. Всё поверх core/computeGoal.
 */
export default function Goals() {
  const { user } = useAuth();
  const { goals, rows, addGoal, addGoalWithItems, removeGoal, setGoalItem, removeGoalItem, toggleGoalFee, setGoalBuyPrice, setGoalHouse } = useMarket();

  if (!user) {
    return (
      <FeaturePromo
        icon="🎯"
        title="Цели — проекты прокачки"
        subtitle="Список материалов под задачу: посчитаем, чего не хватает, где брать дешевле и сколько ещё вложить."
        steps={[
          { n: 1, title: 'Выбери дом или задачу', text: 'Номер дома — подтянем требования по уровням.' },
          { n: 2, title: 'Смотри, где дешевле', text: 'По каждому материалу: рынок или крафт.' },
          { n: 3, title: 'Веди прогресс', text: 'Отмечай собранное — остаток считается сам.' },
        ]}
        mock={<GoalsMock />}
      />
    );
  }
  const [activeId, setActiveId] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [itemOpen, setItemOpen] = useState(false);
  const [houseOpen, setHouseOpen] = useState(false);

  useEffect(() => {
    if (goals.length === 0) setActiveId(null);
    else if (!goals.some((g) => g.id === activeId)) setActiveId(goals[0]!.id);
  }, [goals, activeId]);

  const goal = goals.find((g) => g.id === activeId) ?? null;
  const result = useMemo(() => (goal ? computeGoal(goal, rows) : null), [goal, rows]);

  // Миграция старых проектов прокачки: восстановить данные дома.
  useEffect(() => {
    if (goal && !goal.house) {
      const h = deriveGoalHouse(goal);
      if (h) setGoalHouse(goal.id, h);
    }
  }, [goal, setGoalHouse]);

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabs}
      >
        {goals.map((g) => (
          <Pressable
            key={g.id}
            style={[styles.tab, g.id === activeId && styles.tabOn]}
            onPress={() => setActiveId(g.id)}
          >
            <Text style={[styles.tabText, g.id === activeId && styles.tabTextOn]}>{g.name}</Text>
          </Pressable>
        ))}
        <Pressable style={[styles.tab, styles.tabAdd]} onPress={() => setHouseOpen(true)}>
          <Text style={styles.addBtnText}>🏠 Прокачка дома</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => setNewOpen(true)}>
          <Text style={styles.tabText}>+ Пустой</Text>
        </Pressable>
      </ScrollView>

      {!goal || !result ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Пока нет проектов</Text>
          <Text style={styles.sub}>
            Проект — список материалов под задачу: прокачать дом, собрать на машину. Посчитаем, чего
            не хватает, где дешевле — рынок или крафт — и сколько ещё вложить.
          </Text>
          <Pressable style={styles.primaryBtn} onPress={() => setHouseOpen(true)}>
            <Text style={styles.addBtnText}>🏠 Посчитать прокачку дома</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.stats}>
            <Stat label="Готово" value={`${Math.round(result.progress * 100)}%`} sub={`${result.totalHave}/${result.totalNeed} шт`} />
            <Stat
              label="Осталось"
              value={shortMoney(result.remainingWithFees)}
              sub={result.feesTotal > 0 ? `взносы ${shortMoney(result.feesTotal)}` : undefined}
              color={theme.accent2}
            />
            <Stat label="Целиком" value={shortMoney(result.totalCost + result.feesTotal)} />
          </View>

          <View style={styles.barBg}>
            <View
              style={[
                styles.bar,
                { width: `${Math.round(result.progress * 100)}%`, backgroundColor: result.done ? theme.green : theme.accent },
              ]}
            />
          </View>

          <View style={styles.actions}>
            <Pressable style={styles.primaryBtn} onPress={() => setItemOpen(true)}>
              <Text style={styles.addBtnText}>+ Материал</Text>
            </Pressable>
            <Pressable onPress={() => removeGoal(goal.id)}>
              <Text style={styles.del}>Удалить проект</Text>
            </Pressable>
          </View>

          <FlatList
            data={withSectionHeaders(result.items, result.feeBySection)}
            keyExtractor={(r) => (r.kind === 'head' ? 'h:' + r.section : `i:${r.item.section ?? ''}|${r.item.name}`)}
            contentContainerStyle={{ paddingBottom: 40 }}
            ListHeaderComponent={
              goal.house ? (
                <HouseSummary goal={goal} rows={rows} result={result} onBuyPrice={(p) => setGoalBuyPrice(goal.id, p)} />
              ) : null
            }
            renderItem={({ item: r }) =>
              r.kind === 'head' ? (
                <View style={styles.secHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.secTitle}>{r.section}</Text>
                    {r.fee > 0 && (
                      <Pressable onPress={() => toggleGoalFee(goal.id, r.section)} hitSlop={6}>
                        <Text style={[styles.sub, r.paid && { color: theme.green, textDecorationLine: 'line-through' }]}>
                          {r.paid ? '☑' : '☐'} взнос {money(r.fee)} · {r.hours} ч
                        </Text>
                      </Pressable>
                    )}
                  </View>
                  <Text style={styles.secSum}>{money(r.sum)}</Text>
                </View>
              ) : (
                <ItemRow
                  it={r.item}
                  onHave={(have) =>
                    setGoalItem(goal.id, { name: r.item.name, need: r.item.need, have, section: r.item.section })
                  }
                  onRemove={() => removeGoalItem(goal.id, r.item.name, r.item.section)}
                />
              )
            }
            ListEmptyComponent={<Text style={styles.emptyList}>Добавь материалы проекта.</Text>}
          />
        </>
      )}

      <NameModal
        visible={newOpen}
        title="Новый проект"
        placeholder="Напр. Прокачка дома"
        onClose={() => setNewOpen(false)}
        onSave={(n) => {
          addGoal(n);
          setNewOpen(false);
        }}
      />

      <HouseUpgradeModal
        visible={houseOpen}
        onClose={() => setHouseOpen(false)}
        onCreate={(name, items, fees, house) => {
          addGoalWithItems(name, items, fees, house);
          setHouseOpen(false);
        }}
      />

      {goal && (
        <ItemModal
          visible={itemOpen}
          onClose={() => setItemOpen(false)}
          onSave={(it) => {
            setGoalItem(goal.id, it);
            setItemOpen(false);
          }}
        />
      )}
    </View>
  );
}

function ItemRow({
  it,
  onHave,
  onRemove,
}: {
  it: GoalItemResult;
  onHave: (v: number) => void;
  onRemove: () => void;
}) {
  return (
    <View style={[styles.row, it.done && { opacity: 0.6 }]}>
      <Pressable onPress={() => onHave(it.done ? 0 : it.need)} hitSlop={8} style={{ paddingRight: 8 }}>
        <Text style={{ color: it.done ? theme.green : theme.muted, fontSize: 18 }}>
          {it.done ? '☑' : '☐'}
        </Text>
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={[styles.name, it.done && { textDecorationLine: 'line-through' }]} numberOfLines={1}>
          {it.name}
        </Text>
        <Text style={styles.sub}>
          осталось {it.left} из {it.need} ·{' '}
          {it.via === 'craft' ? 'крафт' : it.via === 'buy' ? 'рынок' : 'нет цены'}
          {it.unit != null ? ` ${money(it.unit)}/шт` : ''}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Text style={styles.lineCost}>{it.lineCost != null ? money(it.lineCost) : '—'}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <TextInput
            style={styles.haveInput}
            keyboardType="numeric"
            value={String(it.have)}
            onChangeText={(v) => onHave(Math.max(0, Number(v) || 0))}
          />
          <Pressable onPress={onRemove}>
            <Text style={styles.del}>✕</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/** Компактные деньги для узких карточек: $4.92M / $175k. */
function shortMoney(v: number): string {
  if (!isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (a >= 10_000) return `$${Math.round(v / 1000)}k`;
  return money(v);
}

/** Плоский список с заголовками разделов и суммой по каждому. */
type Row =
  | { kind: 'head'; section: string; sum: number; fee: number; hours: number; paid: boolean }
  | { kind: 'item'; item: GoalItemResult };

function withSectionHeaders(items: GoalItemResult[], fees: Record<string, { money: number; hours: number; paid?: boolean }>): Row[] {
  const map = new Map<string, GoalItemResult[]>();
  for (const it of items) {
    const key = it.section ?? '';
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(it);
  }
  const out: Row[] = [];
  for (const [section, list] of map) {
    if (section) {
      const fee = fees[section];
      const feeUnpaid = fee && !fee.paid ? fee.money : 0;
      out.push({
        kind: 'head',
        section,
        sum: list.reduce((s, r) => s + (r.lineCost ?? 0), 0) + feeUnpaid,
        fee: fee?.money ?? 0,
        hours: fee?.hours ?? 0,
        paid: !!fee?.paid,
      });
    }
    for (const item of list) out.push({ kind: 'item', item });
  }
  return out;
}

/* ---------------- прокачка дома ---------------- */

const KINDS: UpgradeKind[] = ['workshop', 'kitchen', 'pantry', 'garage'];

/** Сводка по дому: уровни (сейчас→цель), цена покупки, за сколько продать сейчас. */
function HouseSummary({
  goal,
  rows,
  result,
  onBuyPrice,
}: {
  goal: Goal;
  rows: import('@kupec/core').MarketRow[];
  result: import('@kupec/core').GoalResult;
  onBuyPrice: (p: number | undefined) => void;
}) {
  const { api } = useAuth();
  const { server } = useMarket();
  const house = goal.house!;
  const levels = useMemo(() => houseLevelStates(goal), [goal]);
  const resale = useMemo(() => houseResale(rows, house.num, house.type), [rows, house.num, house.type]);
  const gos = useMemo(() => findRealty(house.num, house.type)?.gosPrice ?? null, [house.num, house.type]);
  const [val, setVal] = useState(house.buyPrice ? String(house.buyPrice) : '');
  useEffect(() => setVal(house.buyPrice ? String(house.buyPrice) : ''), [house.buyPrice]);

  // Цена «сейчас» только если есть живые объявления; иначе — последняя из истории.
  const currentAvg = resale?.avg && resale.avg > 0 ? resale.avg : null;
  const [last, setLast] = useState<{ avg: number; daysAgo: number } | null>(null);
  useEffect(() => {
    if (currentAvg != null) {
      setLast(null);
      return;
    }
    let alive = true;
    api
      .getHistory(server, 'houses', String(house.num))
      .then(({ points }) => {
        if (!alive) return;
        const priced = points.filter((p) => p.avg != null && p.avg > 0);
        if (!priced.length) return setLast(null);
        const lastP = priced.reduce((a, b) => (new Date(a.at) > new Date(b.at) ? a : b));
        const daysAgo = Math.max(0, Math.round((Date.now() - new Date(lastP.at).getTime()) / 86_400_000));
        setLast({ avg: lastP.avg!, daysAgo });
      })
      .catch(() => setLast(null));
    return () => {
      alive = false;
    };
  }, [api, server, house.num, currentAvg]);
  const price = currentAvg ?? last?.avg ?? null;

  // Вложено в улучшения = собранные материалы по текущим ценам + оплаченные взносы.
  const investedMaterials = useMemo(
    () => result.items.reduce((s, it) => s + Math.max(0, it.have) * (it.unit ?? it.market ?? 0), 0),
    [result],
  );
  const paidFees = useMemo(
    () => (goal.fees ?? []).filter((f) => f.paid).reduce((s, f) => s + f.money, 0),
    [goal.fees],
  );
  const invested = investedMaterials + paidFees;
  const buy = house.buyPrice ?? 0;
  const estimate = buy + invested;

  const marketNote =
    price != null
      ? `~${shortMoney(price)}${currentAvg == null && last != null ? ` (посл. цена ${last.daysAgo} дн. назад, сейчас нет объявлений)` : ''}`
      : 'цены нет в данных';

  return (
    <View style={styles.houseCard}>
      <View style={styles.houseHead}>
        <Text style={styles.houseTitle}>
          🏠 {house.type === 'house' ? 'Дом' : 'Квартира'} #{house.num}
        </Text>
        <View style={styles.chipRow}>
          {levels.map((l) => {
            const done = l.current >= l.to;
            return (
              <View key={l.kind} style={[styles.lvlChip, done && styles.lvlChipDone]}>
                <Text style={[styles.lvlChipText, done && { color: theme.green }]}>
                  {l.label}: ур. {l.current}
                  {done ? ' ✓' : ` → ${l.to}`}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.houseRow}>
        <View style={styles.houseBox}>
          <Text style={styles.houseLabel}>Купил за</Text>
          <View style={styles.buyInputWrap}>
            <Text style={styles.dollar}>$</Text>
            <TextInput
              style={styles.buyInput}
              keyboardType="numeric"
              placeholder="6 600 000"
              placeholderTextColor={theme.muted}
              value={val}
              onChangeText={setVal}
              onBlur={() => onBuyPrice(val ? Number(val) : undefined)}
            />
          </View>
        </View>
        <View style={styles.houseBox}>
          <Text style={styles.houseLabel}>Вложено в улучшения</Text>
          <Text style={styles.resale} numberOfLines={1} adjustsFontSizeToFit>
            {money(invested)}
          </Text>
          <Text style={styles.houseSub}>
            матер. {shortMoney(investedMaterials)} + взносы {shortMoney(paidFees)}
          </Text>
        </View>
      </View>

      <View style={styles.houseRow}>
        <View style={[styles.houseBox, styles.estimateBox]}>
          <Text style={styles.houseLabel}>≈ Оценка стоимости</Text>
          <Text style={[styles.resale, { color: theme.green }]} numberOfLines={1} adjustsFontSizeToFit>
            {money(estimate)}
          </Text>
          <Text style={styles.houseSub}>
            купил {shortMoney(buy)} + улучшения {shortMoney(invested)}
          </Text>
        </View>
      </View>

      <Text style={styles.houseNote}>
        Оценка = вложено (покупка + улучшения по галкам, материалы по текущим ценам). На рынке похожие #
        {house.num} продают {marketNote}
        {gos != null ? ` · гос-цена ${money(gos)} только у государства` : ''}. Реальная цена — по договорённости.
      </Text>
    </View>
  );
}

/** Мастер прокачки: номер дома → уровни → материалы → проект. */
function HouseUpgradeModal({
  visible,
  onClose,
  onCreate,
}: {
  visible: boolean;
  onClose: () => void;
  onCreate: (
    name: string,
    items: { name: string; need: number; have: number; section?: string }[],
    fees: { section: string; money: number; hours: number }[],
    house?: GoalHouse,
  ) => void;
}) {
  const [type, setType] = useState<'house' | 'apartment'>('house');
  const [num, setNum] = useState('');
  const [picker, setPicker] = useState(false);
  const [from, setFrom] = useState<Record<UpgradeKind, number>>({ workshop: 0, kitchen: 1, pantry: 1, garage: 1 });
  const [to, setTo] = useState<Record<UpgradeKind, number>>({ workshop: 0, kitchen: 1, pantry: 1, garage: 1 });

  const realty = useMemo(() => {
    const n = Number(num);
    return n > 0 ? findRealty(n, type) : undefined;
  }, [num, type]);

  const kinds = type === 'apartment' ? (['kitchen', 'pantry'] as UpgradeKind[]) : KINDS;
  const plans = useMemo(
    () => kinds.map((k) => upgradePlan(k, from[k], to[k], realty?.garageSlots)).filter((p) => p.steps.length > 0),
    [kinds, from, to, realty],
  );
  const total = useMemo(() => mergePlans(plans), [plans]);

  // Дома без роялти, дороже — выше.
  const noRoyalty = useMemo(
    () =>
      REALTIES.filter((r) => r.type === type && r.royaltyCoins === 0)
        .sort((a, b) => b.gosPrice - a.gosPrice)
        .slice(0, 30),
    [type],
  );

  const create = () => {
    if (!total.materials.length) return;
    const label = realty ? `${type === 'house' ? 'Дом' : 'Квартира'} #${realty.num}` : 'Прокачка';
    // Позиции по каждому уровню отдельно: видно, что нужно на 1-й, что на 2-й.
    const items = plans.flatMap((p) =>
      p.steps.flatMap((st) =>
        st.req.map(([name, qty]) => ({
          name,
          need: qty,
          have: 0,
          section: `${UPGRADE_LABEL[p.kind]} · ур. ${st.lvl}`,
        })),
      ),
    );
    const fees = plans.flatMap((p) =>
      p.steps.map((st) => ({
        section: `${UPGRADE_LABEL[p.kind]} · ур. ${st.lvl}`,
        money: st.money,
        hours: st.hours,
      })),
    );
    const house: GoalHouse | undefined = realty
      ? {
          num: realty.num,
          type,
          from: Object.fromEntries(kinds.map((k) => [k, from[k]])),
          to: Object.fromEntries(kinds.map((k) => [k, to[k]])),
        }
      : undefined;
    onCreate(`${label} — прокачка`, items, fees, house);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBg}>
        <View style={[styles.modal, { maxHeight: '90%' }]}>
          <Text style={styles.modalTitle}>Прокачка дома</Text>

          <ScrollView style={{ maxHeight: 460 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Pressable
                style={[styles.tab, type === 'house' && styles.tabOn]}
                onPress={() => setType('house')}
              >
                <Text style={[styles.tabText, type === 'house' && styles.tabTextOn]}>🏠 Дом</Text>
              </Pressable>
              <Pressable
                style={[styles.tab, type === 'apartment' && styles.tabOn]}
                onPress={() => setType('apartment')}
              >
                <Text style={[styles.tabText, type === 'apartment' && styles.tabTextOn]}>🏢 Кв.</Text>
              </Pressable>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Номер"
                placeholderTextColor={theme.muted}
                keyboardType="numeric"
                value={num}
                onChangeText={setNum}
              />
            </View>

            <Pressable onPress={() => setPicker((v) => !v)} style={{ marginTop: 8 }}>
              <Text style={styles.link}>{picker ? 'Скрыть подбор' : '🔎 Подобрать дом без роялти'}</Text>
            </Pressable>

            {picker && (
              <View style={styles.picker}>
                {noRoyalty.map((r) => (
                  <Pressable
                    key={r.num}
                    style={styles.pickRow}
                    onPress={() => {
                      setNum(String(r.num));
                      setPicker(false);
                    }}
                  >
                    <Text style={styles.name}>#{r.num}</Text>
                    <Text style={styles.sub}>
                      {money(r.gosPrice)} · {r.garageSlots} гар · {r.storageKg} кг
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            {num !== '' && !realty && <Text style={styles.warn}>Такого номера нет в каталоге.</Text>}

            {realty && (
              <View style={styles.info}>
                <Text style={styles.sub}>Гос-цена {money(realty.gosPrice)} · за день {money(realty.rentPerDay)}</Text>
                <Text style={styles.sub}>
                  Роялти{' '}
                  <Text style={{ color: realty.royaltyCoins > 0 ? theme.amber : theme.green }}>
                    {realty.royaltyCoins > 0 ? `${realty.royaltyCoins} коинов` : 'нет'}
                  </Text>
                  {'  '}· гараж {realty.garageSlots} · кладовка {realty.storageKg} кг
                </Text>
              </View>
            )}

            {realty &&
              kinds.map((k) => {
                const max = maxLevel(k, realty.garageSlots);
                const min = k === 'workshop' ? 0 : 1;
                return (
                  <View key={k} style={styles.lvlRow}>
                    <Text style={[styles.name, { width: 96 }]}>{UPGRADE_LABEL[k]}</Text>
                    <LevelPick
                      min={min}
                      max={max}
                      value={from[k]}
                      onChange={(v) => {
                        setFrom((p) => ({ ...p, [k]: v }));
                        setTo((p) => ({ ...p, [k]: Math.max(p[k], v) }));
                      }}
                    />
                    <Text style={styles.sub}>→</Text>
                    <LevelPick min={from[k]} max={max} value={to[k]} onChange={(v) => setTo((p) => ({ ...p, [k]: v }))} />
                  </View>
                );
              })}

            {plans.length > 0 && (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.name}>
                  Нужно: {money(total.money)} · {total.hours} ч
                </Text>
                {plans.map((p) =>
                  p.steps.map((st) => (
                    <View key={`${p.kind}-${st.lvl}`}>
                      <View style={styles.stepHead}>
                        <Text style={styles.secTitle}>
                          {UPGRADE_LABEL[p.kind]} · ур. {st.lvl}
                        </Text>
                        <Text style={styles.sub}>
                          {money(st.money)} · {st.hours} ч
                        </Text>
                      </View>
                      {st.req.map(([name, qty]) => (
                        <View key={name} style={styles.matRow}>
                          <Text style={[styles.sub, { flex: 1 }]} numberOfLines={1}>
                            {name}
                          </Text>
                          <Text style={styles.lineCost}>{qty} шт</Text>
                        </View>
                      ))}
                    </View>
                  )),
                )}
              </View>
            )}
          </ScrollView>

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Pressable style={[styles.modalBtn, styles.modalGhost]} onPress={onClose}>
              <Text style={styles.btnGhostText}>Отмена</Text>
            </Pressable>
            <Pressable style={[styles.modalBtn, { backgroundColor: theme.accent }]} onPress={create}>
              <Text style={styles.addBtnText}>Создать проект</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** Выбор уровня стрелками — компактнее селекта на мобильном. */
function LevelPick({
  min,
  max,
  value,
  onChange,
}: {
  min: number;
  max: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <View style={styles.stepper}>
      <Pressable onPress={() => onChange(Math.max(min, value - 1))} hitSlop={8}>
        <Text style={styles.stepBtn}>−</Text>
      </Pressable>
      <Text style={styles.stepVal}>{value === 0 ? 'нет' : value}</Text>
      <Pressable onPress={() => onChange(Math.min(max, value + 1))} hitSlop={8}>
        <Text style={styles.stepBtn}>+</Text>
      </Pressable>
    </View>
  );
}

function Stat({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, color ? { color } : null]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {value}
      </Text>
      {sub && <Text style={styles.statSub}>{sub}</Text>}
    </View>
  );
}

function NameModal({
  visible,
  title,
  placeholder,
  onClose,
  onSave,
}: {
  visible: boolean;
  title: string;
  placeholder: string;
  onClose: () => void;
  onSave: (name: string) => void;
}) {
  const [name, setName] = useState('');
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBg}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>{title}</Text>
          <TextInput
            style={styles.input}
            placeholder={placeholder}
            placeholderTextColor={theme.muted}
            value={name}
            onChangeText={setName}
          />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Pressable style={[styles.modalBtn, styles.modalGhost]} onPress={onClose}>
              <Text style={styles.btnGhostText}>Отмена</Text>
            </Pressable>
            <Pressable
              style={[styles.modalBtn, { backgroundColor: theme.accent }]}
              onPress={() => {
                if (name.trim()) {
                  onSave(name);
                  setName('');
                }
              }}
            >
              <Text style={styles.addBtnText}>Создать</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function ItemModal({
  visible,
  onClose,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (it: { name: string; need: number; have: number }) => void;
}) {
  const [name, setName] = useState('');
  const [need, setNeed] = useState('');
  const [have, setHave] = useState('');

  const submit = () => {
    const n = Number(need) || 0;
    if (!name.trim() || n <= 0) return;
    onSave({ name: name.trim(), need: n, have: Number(have) || 0 });
    setName('');
    setNeed('');
    setHave('');
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBg}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>Материал в проект</Text>
          <TextInput
            style={styles.input}
            placeholder="Название материала"
            placeholderTextColor={theme.muted}
            value={name}
            onChangeText={setName}
          />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Нужно"
              placeholderTextColor={theme.muted}
              keyboardType="numeric"
              value={need}
              onChangeText={setNeed}
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Уже есть"
              placeholderTextColor={theme.muted}
              keyboardType="numeric"
              value={have}
              onChangeText={setHave}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Pressable style={[styles.modalBtn, styles.modalGhost]} onPress={onClose}>
              <Text style={styles.btnGhostText}>Отмена</Text>
            </Pressable>
            <Pressable style={[styles.modalBtn, { backgroundColor: theme.accent }]} onPress={submit}>
              <Text style={styles.addBtnText}>Добавить</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bg, padding: 12, gap: 10 },
  tabsScroll: { flexGrow: 0, flexShrink: 0 },
  tabs: { gap: 8, paddingRight: 12, alignItems: 'center' },
  tab: { backgroundColor: theme.surface, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  tabOn: { backgroundColor: theme.line },
  tabAdd: { backgroundColor: theme.accent },
  tabText: { color: theme.muted, fontSize: 13 },
  tabTextOn: { color: theme.txt, fontWeight: '700' },
  stats: { flexDirection: 'row', gap: 8 },
  houseCard: { backgroundColor: theme.surface, borderRadius: 12, borderWidth: 1, borderColor: theme.line, padding: 12, marginBottom: 10, gap: 10 },
  houseHead: { gap: 8 },
  houseTitle: { color: theme.txt, fontSize: 14, fontWeight: '700' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  lvlChip: { backgroundColor: theme.surface2, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  lvlChipDone: { backgroundColor: theme.green + '26' },
  lvlChipText: { color: theme.muted, fontSize: 11 },
  houseRow: { flexDirection: 'row', gap: 8 },
  houseBox: { flex: 1, backgroundColor: theme.bg, borderRadius: 10, padding: 10 },
  estimateBox: { borderWidth: 1, borderColor: theme.green + '40', backgroundColor: theme.green + '0d' },
  houseLabel: { color: theme.muted, fontSize: 10, textTransform: 'uppercase' },
  resale: { color: theme.green, fontSize: 17, fontWeight: '800', marginTop: 2 },
  houseSub: { color: theme.muted, fontSize: 10, marginTop: 2 },
  buyInputWrap: { flexDirection: 'row', alignItems: 'center', marginTop: 4, borderWidth: 1, borderColor: theme.line, borderRadius: 8, backgroundColor: theme.surface, paddingLeft: 8 },
  dollar: { color: theme.muted, fontSize: 13 },
  buyInput: { flex: 1, color: theme.txt, fontSize: 15, fontWeight: '700', textAlign: 'right', paddingHorizontal: 6, paddingVertical: 6 },
  houseNote: { color: theme.muted, fontSize: 10, lineHeight: 15 },
  stat: { flex: 1, backgroundColor: theme.surface, borderRadius: 12, padding: 12 },
  statLabel: { color: theme.muted, fontSize: 11, textTransform: 'uppercase' },
  statValue: { color: theme.txt, fontSize: 17, fontWeight: '700', marginTop: 2 },
  statSub: { color: theme.muted, fontSize: 11, marginTop: 2 },
  barBg: { height: 8, backgroundColor: theme.surface, borderRadius: 4, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 4 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  primaryBtn: { backgroundColor: theme.accent, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
    gap: 8,
  },
  name: { color: theme.txt, fontSize: 15 },
  sub: { color: theme.muted, fontSize: 12, marginTop: 2 },
  lineCost: { color: theme.txt, fontWeight: '700', fontSize: 14 },
  haveInput: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    color: theme.txt,
    minWidth: 56,
    textAlign: 'right',
  },
  del: { color: theme.muted, fontSize: 12 },
  link: { color: theme.accent2, fontSize: 13 },
  secHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 12,
  },
  secTitle: { color: theme.accent2, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  stepHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 2,
  },
  secSum: { color: theme.txt, fontSize: 13, fontWeight: '700' },
  warn: { color: theme.amber, fontSize: 12, marginTop: 8 },
  info: { marginTop: 10, gap: 2 },
  picker: { marginTop: 8, borderWidth: 1, borderColor: theme.line, borderRadius: 10, overflow: 'hidden' },
  pickRow: { paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.line },
  lvlRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  matRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.bg, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  stepBtn: { color: theme.accent2, fontSize: 17, fontWeight: '700' },
  stepVal: { color: theme.txt, fontSize: 14, minWidth: 30, textAlign: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  emptyTitle: { color: theme.txt, fontSize: 17, fontWeight: '700' },
  emptyList: { color: theme.muted, textAlign: 'center', marginTop: 32 },
  input: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    color: theme.txt,
  },
  addBtnText: { color: '#fff', fontWeight: '700' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 24 },
  modal: { backgroundColor: theme.surface, borderRadius: 14, borderWidth: 1, borderColor: theme.line, padding: 16 },
  modalTitle: { color: theme.txt, fontSize: 16, fontWeight: '700', marginBottom: 12 },
  modalBtn: { flex: 1, borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  modalGhost: { borderWidth: 1, borderColor: theme.line },
  btnGhostText: { color: theme.txt, fontWeight: '600' },
});
