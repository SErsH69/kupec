import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { money, nf, realtyConfigs, type RealtyConfig } from '@kupec/core';
import { theme } from '../lib/theme';

type TypeFilter = 'all' | 'house' | 'apartment';
type SortKey = 'gos' | 'garage' | 'storage' | 'ppl' | 'royalty';

const SORTS: { key: SortKey; field: keyof RealtyConfig; label: string; dir: 1 | -1 }[] = [
  { key: 'gos', field: 'gosPrice', label: 'Цена', dir: 1 },
  { key: 'garage', field: 'garageSlots', label: 'Гараж', dir: -1 },
  { key: 'storage', field: 'storageKg', label: 'Склад', dir: -1 },
  { key: 'ppl', field: 'maxPpl', label: 'Подселение', dir: -1 },
  { key: 'royalty', field: 'royaltyCoins', label: 'Роялти', dir: 1 },
];

export default function Realty() {
  const all = useMemo(() => realtyConfigs(), []);
  const [type, setType] = useState<TypeFilter>('all');
  const [noRoyalty, setNoRoyalty] = useState(false);
  const [budget, setBudget] = useState('');
  const [sort, setSort] = useState<SortKey>('gos');
  const cap = Number(budget) || Infinity;

  const data = useMemo(() => {
    const s = SORTS.find((x) => x.key === sort)!;
    return all
      .filter((c) => (type === 'all' || c.type === type) && (!noRoyalty || c.royaltyCoins === 0) && c.gosPrice <= cap)
      .sort((a, b) => (Number(a[s.field]) - Number(b[s.field])) * s.dir);
  }, [all, type, noRoyalty, cap, sort]);

  const header = (
    <View style={{ gap: 10, marginBottom: 8 }}>
      <View style={styles.note}>
        <Text style={styles.noteText}>
          Что дом/квартира даёт за деньги. <Text style={{ color: theme.txt }}>Роялти</Text> (🪙) —
          постоянный расход премиум-валюты; «без роялти» — платишь раз. Окупаемости нет: оплата за день
          у всех ~0.25% цены — сравнивай по роялти и по тому, что объект даёт.
        </Text>
      </View>
      <View style={styles.filters}>
        <Chip label="Все" active={type === 'all'} onPress={() => setType('all')} />
        <Chip label="🏠 Дома" active={type === 'house'} onPress={() => setType('house')} />
        <Chip label="🏢 Кв." active={type === 'apartment'} onPress={() => setType('apartment')} />
        <Chip label="без роялти" active={noRoyalty} color={theme.green} onPress={() => setNoRoyalty((v) => !v)} />
      </View>
      <View style={styles.budgetRow}>
        <Text style={styles.budgetLabel}>бюджет $</Text>
        <TextInput
          style={styles.budgetInput}
          keyboardType="numeric"
          placeholder="любой"
          placeholderTextColor={theme.muted}
          value={budget}
          onChangeText={setBudget}
        />
        <Text style={styles.count}>{data.length} вариантов</Text>
      </View>
      <View style={styles.sortRow}>
        <Text style={styles.budgetLabel}>сортировать:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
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
        keyExtractor={(c) => `${c.type}:${c.sampleNum}`}
        contentContainerStyle={{ padding: 12, paddingBottom: 40 }}
        ListHeaderComponent={header}
        renderItem={({ item: c }) => <RealtyCard c={c} />}
        ListEmptyComponent={<Text style={styles.empty}>Ничего не подходит под фильтр.</Text>}
      />
    </View>
  );
}

function RealtyCard({ c }: { c: RealtyConfig }) {
  const roy = c.royaltyCoins > 0;
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.name} numberOfLines={1}>
            {c.type === 'house' ? '🏠 Дом' : '🏢 Квартира'} <Text style={styles.num}>напр. №{c.sampleNum}</Text>
          </Text>
          <Text style={styles.sub}>
            {c.count} шт · содержание {money(c.rentPerDay)}/день
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.price}>{money(c.gosPrice)}</Text>
          {roy ? (
            <Text style={styles.royalty}>{nf(c.royaltyCoins)} 🪙 роялти</Text>
          ) : (
            <Text style={styles.noRoyalty}>без роялти</Text>
          )}
        </View>
      </View>
      <View style={styles.specs}>
        <Spec label="Гараж" value={`${c.garageSlots} мест`} />
        <Spec label="Склад" value={`${nf(c.storageKg)} кг`} />
        <Spec label="Подселение" value={`${c.maxPpl}`} />
        {/* Семью можно создать только в доме (правило игры, признака в данных нет). */}
        <View style={{ flex: 1 }}>
          <Text style={styles.specLabel}>👪 Семья</Text>
          <Text style={[styles.specValue, { color: c.type === 'house' ? theme.green : theme.muted }]}>
            {c.type === 'house' ? 'можно' : 'нельзя'}
          </Text>
        </View>
      </View>
    </View>
  );
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.specLabel}>{label}</Text>
      <Text style={styles.specValue}>{value}</Text>
    </View>
  );
}

function Chip({ label, active, onPress, color }: { label: string; active: boolean; onPress: () => void; color?: string }) {
  return (
    <Pressable
      style={[styles.chip, active && { backgroundColor: (color ?? theme.accent) + '26', borderColor: color ?? theme.accent }]}
      onPress={onPress}
    >
      <Text style={[styles.chipText, active && { color: color ?? theme.txt, fontWeight: '700' }]}>{label}</Text>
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
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: theme.txt,
    fontSize: 13,
    minWidth: 90,
    textAlign: 'right',
  },
  count: { color: theme.muted, fontSize: 12, marginLeft: 'auto' },
  empty: { color: theme.muted, textAlign: 'center', marginTop: 32 },
  card: { backgroundColor: theme.surface, borderRadius: 12, borderWidth: 1, borderColor: theme.line, padding: 12, marginBottom: 10, gap: 10 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between' },
  name: { color: theme.txt, fontSize: 15, fontWeight: '600' },
  num: { color: theme.muted, fontWeight: '400', fontSize: 13 },
  sub: { color: theme.muted, fontSize: 12, marginTop: 2 },
  price: { color: theme.txt, fontSize: 15, fontWeight: '800' },
  royalty: { color: theme.red, fontSize: 11, fontWeight: '700', marginTop: 3 },
  noRoyalty: { color: theme.green, fontSize: 11, fontWeight: '700', marginTop: 3 },
  specs: { flexDirection: 'row', gap: 8, backgroundColor: theme.bg, borderRadius: 10, padding: 10 },
  specLabel: { color: theme.muted, fontSize: 10, textTransform: 'uppercase' },
  specValue: { color: theme.txt, fontSize: 13, fontWeight: '700', marginTop: 2 },
});
