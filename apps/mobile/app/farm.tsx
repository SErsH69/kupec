import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { computeFarmRoutes, money, type FarmCategory, type FarmRoute } from '@kupec/core';
import { useMarket } from '../lib/market';
import { theme } from '../lib/theme';

const CATS: { cat: FarmCategory; icon: string }[] = [
  { cat: 'Рыба', icon: '🎣' },
  { cat: 'Мясо/охота', icon: '🏹' },
  { cat: 'Руда', icon: '⛏️' },
  { cat: 'Дерево', icon: '🪓' },
  { cat: 'Урожай', icon: '🌾' },
];

export default function Farm() {
  const { items, loading, loaded, error, load, server } = useMarket();
  const all = useMemo(() => computeFarmRoutes(items), [items]);
  const [cat, setCat] = useState<FarmCategory | null>(null);

  const present = useMemo(() => CATS.filter((c) => all.some((r) => r.farmCat === c.cat)), [all]);
  const data = useMemo(() => {
    const list = cat ? all.filter((r) => r.farmCat === cat) : all;
    return [...list].sort((a, b) => b.bestPrice - a.bestPrice);
  }, [all, cat]);

  const header = (
    <View style={{ gap: 10, marginBottom: 8 }}>
      <View style={styles.note}>
        <Text style={styles.noteText}>
          Фарм = время, не деньги. Собирай, что дороже и хорошо продаётся.{' '}
          <Text style={{ color: theme.txt }}>«Сдавать»</Text> — где выгоднее продать штуку: на рынок или
          скупщику (НПС берёт мгновенно). Скоростей добычи в данных нет — сравнивай по цене и спросу.
        </Text>
      </View>
      <Pressable style={styles.loadBtn} onPress={load}>
        <Text style={styles.loadText}>🔄 Загрузить с сервера ({server})</Text>
      </Pressable>
      {loading && <ActivityIndicator color={theme.accent} />}
      {error && <Text style={styles.err}>{error}</Text>}
      {all.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="Все" active={cat === null} onPress={() => setCat(null)} />
          {present.map((c) => (
            <Chip key={c.cat} label={`${c.icon} ${c.cat}`} active={cat === c.cat} onPress={() => setCat(c.cat)} />
          ))}
        </ScrollView>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={data}
        keyExtractor={(r) => String(r.id)}
        contentContainerStyle={{ padding: 12, paddingBottom: 40 }}
        ListHeaderComponent={header}
        renderItem={({ item: r }) => <FarmCard r={r} />}
        ListEmptyComponent={
          !loading ? (
            <Text style={styles.empty}>{loaded ? 'Нет сырья.' : 'Загрузи рынок — появится сырьё для фарма.'}</Text>
          ) : null
        }
      />
    </View>
  );
}

function FarmCard({ r }: { r: FarmRoute }) {
  const npc = r.bestVenue === 'npc';
  return (
    <View style={styles.card}>
      <View style={{ flex: 1, paddingRight: 8 }}>
        <Text style={styles.name} numberOfLines={1}>
          {r.name}
        </Text>
        <Text style={styles.sub}>
          {r.farmCat} · рынок {money(r.avg)}
          {r.npcBuy != null ? ` · скупщик ${money(r.npcBuy)}` : ''}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <View style={[styles.badge, { backgroundColor: npc ? theme.green + '26' : theme.surface2 }]}>
          <Text style={[styles.badgeText, { color: npc ? theme.green : theme.muted }]}>
            {npc ? '🏛️ скупщику' : 'на рынок'}
          </Text>
        </View>
        <Text style={styles.price}>{money(r.bestPrice)}</Text>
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
  note: { backgroundColor: theme.amber + '14', borderRadius: 10, borderWidth: 1, borderColor: theme.amber + '40', padding: 10 },
  noteText: { color: theme.muted, fontSize: 11, lineHeight: 16 },
  loadBtn: { backgroundColor: theme.accent, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  loadText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  err: { color: theme.red, textAlign: 'center' },
  chips: { gap: 6, paddingRight: 12 },
  chip: { borderWidth: 1, borderColor: theme.line, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, flexGrow: 0 },
  chipOn: { backgroundColor: theme.accent + '26', borderColor: theme.accent },
  chipText: { color: theme.muted, fontSize: 12 },
  empty: { color: theme.muted, textAlign: 'center', marginTop: 32 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.line,
    padding: 12,
    marginBottom: 10,
  },
  name: { color: theme.txt, fontSize: 15, fontWeight: '600' },
  sub: { color: theme.muted, fontSize: 12, marginTop: 2 },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  price: { color: theme.txt, fontSize: 15, fontWeight: '800', marginTop: 3 },
});
