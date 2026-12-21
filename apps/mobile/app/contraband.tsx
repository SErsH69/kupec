import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  contrabandLoot,
  contrabandSections,
  nextSpawn,
  money,
  nf,
  type ContrabandCategory,
  type ContrabandLoot,
} from '@kupec/core';
import { useMarket } from '../lib/market';
import { theme } from '../lib/theme';

const CAT_LABEL: Record<ContrabandCategory, string> = {
  industrial: 'Промышленные',
  mechanical: 'Механические',
  chemical: 'Химические',
};
const CAT_COLOR: Record<ContrabandCategory, string> = {
  industrial: theme.amber,
  mechanical: theme.accent2,
  chemical: theme.green,
};

/** Минута суток по Москве (расписание — в игровом/МСК времени). */
function nowMskMinutes(): number {
  try {
    const parts = new Intl.DateTimeFormat('ru-RU', {
      timeZone: 'Europe/Moscow',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
    const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
    return h * 60 + m;
  } catch {
    const d = new Date();
    return d.getUTCHours() * 60 + d.getUTCMinutes() + 180; // UTC+3
  }
}

function fmtIn(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h} ч ${m} мин` : `${m} мин`;
}

const CATS: ContrabandCategory[] = ['industrial', 'mechanical', 'chemical'];

export default function Contraband() {
  const { rows, loading, loaded, load, server } = useMarket();
  const sections = contrabandSections();
  const [kind, setKind] = useState<'stash' | 'delivery'>(sections[0]?.kind ?? 'stash');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<ContrabandCategory | '*'>('*');
  const [nowMin, setNowMin] = useState(nowMskMinutes());

  useEffect(() => {
    const id = setInterval(() => setNowMin(nowMskMinutes()), 30_000);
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

  const header = (
    <View style={{ gap: 10, marginBottom: 8 }}>
      <View style={styles.note}>
        <Text style={styles.noteText}>
          Контрабанда: схрон и поставка спавнятся по зонам и расписанию (ниже), найденное продаёшь на
          рынке. Предметы — справочник, <Text style={{ color: theme.txt }}>цены из живого рынка</Text>:
          «дороже сверху» = что выгоднее вынести. Время — игровое (МСК).
        </Text>
      </View>

      <Pressable style={styles.loadBtn} onPress={load}>
        <Text style={styles.loadText}>🔄 Загрузить с сервера ({server})</Text>
      </Pressable>
      {loading && <ActivityIndicator color={theme.accent} />}

      {/* Раздел */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {sections.map((s) => (
          <Chip key={s.kind} label={s.title} active={s.kind === kind} onPress={() => setKind(s.kind)} />
        ))}
      </ScrollView>

      {/* Зоны */}
      {section.groups.map((g) => {
        const ns = nextSpawn(g.spawnTimes, nowMin);
        return (
          <View key={g.title} style={styles.zone}>
            <View style={styles.zoneTop}>
              <Text style={styles.zoneTitle}>{g.title}</Text>
              {ns && (
                <Text style={styles.zoneNext}>
                  в <Text style={{ color: theme.accent2, fontWeight: '700' }}>{ns.at}</Text> · через {fmtIn(ns.inMin)}
                </Text>
              )}
            </View>
            {g.subtitle ? <Text style={styles.zoneSub}>{g.subtitle}</Text> : null}
            <Text style={styles.zoneTimes}>{g.spawnTimes.join(' · ')}</Text>
            {g.locations.map((l) => (
              <View key={l.name} style={styles.loc}>
                <Text style={styles.locName} numberOfLines={1}>
                  {l.name}
                </Text>
                {l.type ? (
                  <View style={[styles.badge, { backgroundColor: CAT_COLOR[l.type] + '26' }]}>
                    <Text style={[styles.badgeText, { color: CAT_COLOR[l.type] }]}>{CAT_LABEL[l.type]}</Text>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        );
      })}
      {section.nightNote ? <Text style={styles.night}>🌙 {section.nightNote}</Text> : null}

      {/* Лут */}
      <TextInput
        style={styles.search}
        placeholder="🔍 Поиск предмета…"
        placeholderTextColor={theme.muted}
        value={q}
        onChangeText={setQ}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="Все" active={cat === '*'} onPress={() => setCat('*')} />
        {CATS.map((c) => (
          <Chip key={c} label={CAT_LABEL[c]} active={cat === c} onPress={() => setCat(c)} />
        ))}
      </ScrollView>
      <Text style={styles.count}>{data.length} предметов</Text>
      {!hasMarket && (
        <Text style={styles.hint}>Загрузи рынок — колонка «Рынок» заполнится и список отсортируется по выгоде.</Text>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={data}
        keyExtractor={(r) => `${r.category}:${r.id}`}
        contentContainerStyle={{ padding: 12, paddingBottom: 40 }}
        ListHeaderComponent={header}
        renderItem={({ item: r }) => <LootCard r={r} />}
        ListEmptyComponent={
          !loading ? (
            <Text style={styles.empty}>{loaded ? 'Ничего не найдено.' : 'Нажми «Загрузить».'}</Text>
          ) : null
        }
      />
    </View>
  );
}

function LootCard({ r }: { r: ContrabandLoot }) {
  return (
    <View style={styles.card}>
      <View style={{ flex: 1, paddingRight: 8 }}>
        <Text style={styles.name} numberOfLines={2}>
          {r.title}
        </Text>
        <View style={[styles.badge, { backgroundColor: CAT_COLOR[r.category] + '26', alignSelf: 'flex-start', marginTop: 4 }]}>
          <Text style={[styles.badgeText, { color: CAT_COLOR[r.category] }]}>{CAT_LABEL[r.category]}</Text>
        </View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {r.avg == null ? (
          <Text style={styles.noPrice}>нет на рынке</Text>
        ) : (
          <>
            <Text style={styles.price}>{money(r.avg)}</Text>
            <Text style={styles.priceSub}>{nf(r.perDay)}/день</Text>
          </>
        )}
      </View>
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.chip, active && styles.chipOn]} onPress={onPress}>
      <Text style={[styles.chipText, active && { color: theme.txt, fontWeight: '700' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bg },
  note: { backgroundColor: theme.accent + '14', borderRadius: 10, borderWidth: 1, borderColor: theme.accent + '40', padding: 10 },
  noteText: { color: theme.muted, fontSize: 11, lineHeight: 16 },
  loadBtn: { backgroundColor: theme.accent, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  loadText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  chips: { gap: 6, paddingRight: 12, alignItems: 'center' },
  chip: { borderWidth: 1, borderColor: theme.line, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, flexGrow: 0 },
  chipOn: { backgroundColor: theme.accent + '26', borderColor: theme.accent },
  chipText: { color: theme.muted, fontSize: 12 },
  zone: { backgroundColor: theme.surface, borderRadius: 12, borderWidth: 1, borderColor: theme.line, padding: 12, gap: 4 },
  zoneTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  zoneTitle: { color: theme.txt, fontSize: 14, fontWeight: '700' },
  zoneNext: { color: theme.muted, fontSize: 11 },
  zoneSub: { color: theme.muted, fontSize: 11 },
  zoneTimes: { color: theme.muted, fontSize: 11, marginBottom: 2 },
  loc: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  locName: { color: theme.txt, fontSize: 13, flex: 1 },
  night: { color: theme.amber, fontSize: 11, backgroundColor: theme.amber + '14', borderRadius: 8, padding: 8 },
  search: {
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.line, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 9, color: theme.txt, fontSize: 13,
  },
  count: { color: theme.muted, fontSize: 12 },
  hint: { color: theme.muted, fontSize: 11, fontStyle: 'italic' },
  empty: { color: theme.muted, textAlign: 'center', marginTop: 32 },
  card: {
    backgroundColor: theme.surface, borderRadius: 12, borderWidth: 1, borderColor: theme.line,
    padding: 12, marginBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  name: { color: theme.txt, fontSize: 15, fontWeight: '600' },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  price: { color: theme.txt, fontSize: 16, fontWeight: '800' },
  priceSub: { color: theme.muted, fontSize: 11, marginTop: 1 },
  noPrice: { color: theme.muted, fontSize: 12 },
});
