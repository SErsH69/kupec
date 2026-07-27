import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { journalAnalytics, money, type KindStat, type Trade } from '@kupec/core';
import { theme } from '../lib/theme';

/** Аналитика журнала (мобилка): крафт vs перекуп, прибыль по неделям, топ товаров. */
export function JournalAnalytics({ trades }: { trades: Trade[] }) {
  const a = useMemo(() => journalAnalytics(trades), [trades]);

  if (a.totalRealized === 0 && a.byItem.every((i) => i.realized === 0)) {
    return (
      <Text style={styles.empty}>
        Пока нечего анализировать — закрой несколько сделок, и здесь появится, что приносит больше денег.
      </Text>
    );
  }

  const topItems = a.byItem.filter((i) => i.realized !== 0).slice(0, 10);
  const maxItem = Math.max(1, ...topItems.map((i) => Math.abs(i.realized)));
  const maxWeek = Math.max(1, ...a.byWeek.map((w) => Math.abs(w.realized)));
  const fmt = (ts: number) => new Date(ts).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <KindCard title="🔨 Крафт" color={theme.amber} s={a.craft} />
        <KindCard title="💱 Перекуп" color={theme.accent2} s={a.flip} />
      </View>

      {a.byWeek.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.h}>📈 Прибыль по неделям</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 8 }}>
            {a.byWeek.map((w) => (
              <View key={w.ts} style={{ alignItems: 'center', width: 44 }}>
                <Text style={[styles.wk, { color: w.realized >= 0 ? theme.green : theme.red }]} numberOfLines={1}>
                  {w.realized >= 0 ? '+' : '−'}
                  {shortK(Math.abs(w.realized))}
                </Text>
                <View style={styles.barBox}>
                  <View
                    style={{
                      width: '100%',
                      height: `${Math.max(2, (Math.abs(w.realized) / maxWeek) * 100)}%`,
                      backgroundColor: w.realized >= 0 ? theme.green : theme.red,
                      borderTopLeftRadius: 3,
                      borderTopRightRadius: 3,
                      opacity: 0.7,
                    }}
                  />
                </View>
                <Text style={styles.wkLabel}>{fmt(w.ts)}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.h}>🏆 Что приносит больше денег</Text>
        <View style={{ gap: 8, marginTop: 8 }}>
          {topItems.map((i) => (
            <View key={i.item}>
              <View style={styles.itemRow}>
                <Text style={styles.itemName} numberOfLines={1}>
                  {i.item}
                </Text>
                <Text style={[styles.itemVal, { color: i.realized >= 0 ? theme.green : theme.red }]}>
                  {i.realized > 0 ? '+' : ''}
                  {money(i.realized)}
                </Text>
              </View>
              <View style={styles.track}>
                <View
                  style={{
                    height: '100%',
                    width: `${(Math.abs(i.realized) / maxItem) * 100}%`,
                    backgroundColor: i.realized >= 0 ? theme.green : theme.red,
                    opacity: 0.28,
                    borderRadius: 4,
                  }}
                />
              </View>
              <Text style={styles.itemSub}>
                {i.count} сд.{i.roi != null ? ` · ROI ${i.roi.toFixed(0)}%` : ''}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

function KindCard({ title, color, s }: { title: string; color: string; s: KindStat }) {
  return (
    <View style={[styles.card, { flex: 1 }]}>
      <Text style={[styles.kindTitle, { color }]}>{title}</Text>
      <Text style={styles.kindLabel}>ПРИБЫЛЬ</Text>
      <Text style={[styles.kindVal, { color: s.realized >= 0 ? theme.green : theme.red }]} numberOfLines={1} adjustsFontSizeToFit>
        {s.realized > 0 ? '+' : ''}
        {money(s.realized)}
      </Text>
      <Text style={styles.kindSub}>
        {s.count} сд. · ROI {s.roi != null ? `${s.roi.toFixed(0)}%` : '—'}
      </Text>
    </View>
  );
}

function shortK(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(Math.round(n));
}

const styles = StyleSheet.create({
  empty: { color: theme.muted, textAlign: 'center', marginTop: 24, lineHeight: 20 },
  card: { backgroundColor: theme.surface, borderRadius: 12, borderWidth: 1, borderColor: theme.line, padding: 12 },
  h: { color: theme.txt, fontSize: 14, fontWeight: '700' },
  kindTitle: { fontSize: 13, fontWeight: '700' },
  kindLabel: { color: theme.muted, fontSize: 10, textTransform: 'uppercase', marginTop: 8 },
  kindVal: { fontSize: 20, fontWeight: '800', marginTop: 2 },
  kindSub: { color: theme.muted, fontSize: 11, marginTop: 4 },
  wk: { fontSize: 10, fontWeight: '700' },
  barBox: { height: 80, width: '100%', justifyContent: 'flex-end', marginTop: 4 },
  wkLabel: { color: theme.muted, fontSize: 10, marginTop: 4 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  itemName: { color: theme.txt, fontSize: 13, flex: 1, paddingRight: 8 },
  itemVal: { fontSize: 13, fontWeight: '700' },
  track: { height: 5, backgroundColor: theme.bg, borderRadius: 4, marginTop: 3, overflow: 'hidden' },
  itemSub: { color: theme.muted, fontSize: 10, marginTop: 2 },
});
