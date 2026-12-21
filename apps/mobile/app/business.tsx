import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { businessConfigs, businessList, money, nf, type BusinessRow } from '@kupec/core';
import { theme } from '../lib/theme';

type GroupFilter = 'all' | 'business' | 'property';
type SortKey = 'gos' | 'weight';

const SORTS: { key: SortKey; label: string; dir: 1 | -1 }[] = [
  { key: 'gos', label: 'Цена', dir: 1 },
  { key: 'weight', label: 'Склад', dir: -1 },
];

export default function Business() {
  const all = useMemo(() => businessList(), []);
  const kinds = useMemo(() => businessConfigs(), []);
  const [group, setGroup] = useState<GroupFilter>('all');
  const [kind, setKind] = useState('');
  const [budget, setBudget] = useState('');
  const [sort, setSort] = useState<SortKey>('gos');
  const cap = Number(budget) || Infinity;

  const kindChips = useMemo(() => kinds.filter((c) => group === 'all' || c.group === group), [kinds, group]);

  const data = useMemo(() => {
    const s = SORTS.find((x) => x.key === sort)!;
    return all
      .filter((r) => (group === 'all' || r.group === group) && (!kind || r.kind === kind) && r.gos <= cap)
      .sort((a, b) => ((sort === 'gos' ? a.gos - b.gos : a.weight - b.weight) * s.dir) || a.gos - b.gos);
  }, [all, group, kind, cap, sort]);

  const header = (
    <View style={{ gap: 10, marginBottom: 8 }}>
      <View style={styles.note}>
        <Text style={styles.noteText}>
          Справочник бизнесов и офисов/складов: гос-цена, $/день (у офисов/складов) и склад в кг (у складов).{' '}
          <Text style={{ color: theme.txt }}>Окупаемости нет</Text> — дохода бизнесов в данных нет, это сравнение «что
          сколько стоит и что даёт». Склад = 16 т за $15.2M (или аренда $38k/день).
        </Text>
      </View>
      <View style={styles.filters}>
        <Chip label="Все" active={group === 'all'} onPress={() => { setGroup('all'); setKind(''); }} />
        <Chip label="🏪 Бизнесы" active={group === 'business'} onPress={() => { setGroup('business'); setKind(''); }} />
        <Chip label="🏢 Офисы/склады" active={group === 'property'} onPress={() => { setGroup('property'); setKind(''); }} />
      </View>
      <View style={styles.sortRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
          <Chip label="Все виды" active={!kind} onPress={() => setKind('')} />
          {kindChips.map((c) => (
            <Chip key={c.slug} label={`${c.label} ${c.count}`} active={kind === c.slug} onPress={() => setKind((v) => (v === c.slug ? '' : c.slug))} />
          ))}
        </ScrollView>
      </View>
      <View style={styles.budgetRow}>
        <Text style={styles.budgetLabel}>бюджет $</Text>
        <TextInput style={styles.budgetInput} keyboardType="numeric" placeholder="любой" placeholderTextColor={theme.muted} value={budget} onChangeText={setBudget} />
        <Text style={styles.count}>{data.length} объектов</Text>
      </View>
      <View style={styles.sortRow}>
        <Text style={styles.budgetLabel}>сортировать:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
          {SORTS.map((s) => (
            <Chip key={s.key} label={s.label} active={sort === s.key} onPress={() => setSort(s.key)} />
          ))}
        </ScrollView>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={data}
        keyExtractor={(r) => `${r.kind}:${r.number}`}
        contentContainerStyle={{ padding: 12, paddingBottom: 40 }}
        ListHeaderComponent={header}
        renderItem={({ item: r }) => <BizCard r={r} />}
        ListEmptyComponent={<Text style={styles.empty}>Ничего не подходит под фильтр.</Text>}
      />
    </View>
  );
}

function BizCard({ r }: { r: BusinessRow }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.name} numberOfLines={1}>
            {r.label} <Text style={styles.num}>#{r.number}</Text>
          </Text>
          <Text style={styles.sub}>
            {r.group === 'property' ? 'офис/склад' : 'бизнес'}
            {r.rent > 0 ? ` · ${money(r.rent)}/день` : ''}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.price}>{money(r.gos)}</Text>
          {r.weight > 0 && <Text style={styles.weight}>{nf(r.weight)} кг склад</Text>}
        </View>
      </View>
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={[styles.chip, { flexGrow: 0 }, active && { backgroundColor: theme.accent + '26', borderColor: theme.accent }]}
      onPress={onPress}
    >
      <Text style={[styles.chipText, active && { color: theme.txt, fontWeight: '700' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bg },
  note: { backgroundColor: theme.amber + '14', borderRadius: 10, borderWidth: 1, borderColor: theme.amber + '40', padding: 10 },
  noteText: { color: theme.muted, fontSize: 11, lineHeight: 16 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderColor: theme.line, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  chipText: { color: theme.muted, fontSize: 12 },
  budgetRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  budgetLabel: { color: theme.muted, fontSize: 12 },
  budgetInput: {
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.line, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 6, color: theme.txt, fontSize: 13, minWidth: 90, textAlign: 'right',
  },
  count: { color: theme.muted, fontSize: 12, marginLeft: 'auto' },
  empty: { color: theme.muted, textAlign: 'center', marginTop: 32 },
  card: { backgroundColor: theme.surface, borderRadius: 12, borderWidth: 1, borderColor: theme.line, padding: 12, marginBottom: 10 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between' },
  name: { color: theme.txt, fontSize: 15, fontWeight: '600' },
  num: { color: theme.muted, fontWeight: '400', fontSize: 13 },
  sub: { color: theme.muted, fontSize: 12, marginTop: 2 },
  price: { color: theme.txt, fontSize: 15, fontWeight: '800' },
  weight: { color: theme.green, fontSize: 11, fontWeight: '700', marginTop: 3 },
});
