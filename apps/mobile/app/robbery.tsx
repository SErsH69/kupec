import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  computeRobbery,
  money,
  RARITY_LABEL,
  RARITY_ORDER,
  type Rarity,
  type RobberyRow,
} from '@kupec/core';
import { theme } from '../lib/theme';

const RARITY_COLOR: Record<Rarity, string> = {
  Common: theme.muted,
  Uncommon: theme.green,
  Rare: theme.accent2,
  Epic: theme.amber,
  Legendary: theme.red,
};
const RARITIES: Rarity[] = ['Legendary', 'Epic', 'Rare', 'Uncommon', 'Common'];

export default function Robbery() {
  const [premium, setPremium] = useState(false);
  const [q, setQ] = useState('');
  const [rar, setRar] = useState<Rarity | '*'>('*');

  const rows = useMemo(() => computeRobbery(premium), [premium]);
  const data = useMemo(() => {
    const ql = q.toLowerCase().trim();
    return rows.filter((r) => (rar === '*' || r.rarity === rar) && (!ql || r.name.toLowerCase().includes(ql)));
  }, [rows, q, rar]);

  const header = (
    <View style={{ gap: 10, marginBottom: 8 }}>
      <View style={styles.note}>
        <Text style={styles.noteText}>
          Лут из ограбления домов и цена скупки. Вес ограничен — главная метрика{' '}
          <Text style={{ color: theme.green }}>$/кг</Text> (плотность ценности), по ней и сортировка.
          Цены фиксированные (снимок вики). <Text style={{ color: theme.txt }}>Premium</Text> +25%.
        </Text>
      </View>
      <TextInput
        style={styles.search}
        placeholder="🔍 Поиск предмета…"
        placeholderTextColor={theme.muted}
        value={q}
        onChangeText={setQ}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="Все" active={rar === '*'} onPress={() => setRar('*')} />
        {RARITIES.map((r) => (
          <Chip key={r} label={RARITY_LABEL[r]} active={rar === r} onPress={() => setRar(r)} />
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable style={[styles.prem, premium && styles.premOn]} onPress={() => setPremium((v) => !v)}>
          <Text style={[styles.premText, premium && { color: theme.green }]}>⭐ Premium +25%</Text>
        </Pressable>
        <Text style={styles.count}>{data.length} предметов</Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={data}
        keyExtractor={(r) => String(r.id)}
        contentContainerStyle={{ padding: 12, paddingBottom: 40 }}
        ListHeaderComponent={header}
        renderItem={({ item: r }) => <RobCard r={r} />}
      />
    </View>
  );
}

function RobCard({ r }: { r: RobberyRow }) {
  const color = RARITY_COLOR[r.rarity];
  return (
    <View style={styles.card}>
      <View style={{ flex: 1, paddingRight: 8 }}>
        <Text style={styles.name} numberOfLines={2}>
          {r.name}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
          <View style={[styles.badge, { backgroundColor: color + '26' }]}>
            <Text style={[styles.badgeText, { color }]}>{RARITY_LABEL[r.rarity]}</Text>
          </View>
          <Text style={styles.weight}>{r.weight} кг</Text>
        </View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={styles.perKg}>{money(Math.round(r.perKg))}/кг</Text>
        <Text style={styles.price}>{money(r.price)}</Text>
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
  search: {
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.line, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 9, color: theme.txt, fontSize: 13,
  },
  chips: { gap: 6, paddingRight: 12, alignItems: 'center' },
  chip: { borderWidth: 1, borderColor: theme.line, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, flexGrow: 0 },
  chipOn: { backgroundColor: theme.accent + '26', borderColor: theme.accent },
  chipText: { color: theme.muted, fontSize: 12 },
  prem: { borderWidth: 1, borderColor: theme.line, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
  premOn: { backgroundColor: theme.green + '26', borderColor: theme.green },
  premText: { color: theme.muted, fontSize: 12, fontWeight: '600' },
  count: { color: theme.muted, fontSize: 12 },
  card: {
    backgroundColor: theme.surface, borderRadius: 12, borderWidth: 1, borderColor: theme.line,
    padding: 12, marginBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  name: { color: theme.txt, fontSize: 15, fontWeight: '600' },
  weight: { color: theme.muted, fontSize: 12 },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  perKg: { color: theme.green, fontSize: 16, fontWeight: '800' },
  price: { color: theme.muted, fontSize: 12, marginTop: 2 },
});
