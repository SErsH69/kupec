import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { CHANGELOG, CHANGE_META } from '@kupec/core';
import { theme } from '../lib/theme';

export default function Changelog() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 12, gap: 16 }}>
      {CHANGELOG.map((rel, i) => (
        <View key={rel.version}>
          <View style={styles.head}>
            <View style={styles.ver}>
              <Text style={styles.verText}>v{rel.version}</Text>
            </View>
            {i === 0 && (
              <View style={styles.fresh}>
                <Text style={styles.freshText}>свежее</Text>
              </View>
            )}
            <Text style={styles.title}>{rel.title}</Text>
            <Text style={styles.date}>{rel.date}</Text>
          </View>
          <View style={{ gap: 8, marginTop: 8 }}>
            {rel.changes.map((c, j) => (
              <View key={j} style={styles.item}>
                <Text style={styles.icon}>{CHANGE_META[c.type].icon}</Text>
                <Text style={styles.text}>{c.text}</Text>
              </View>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bg },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  ver: { backgroundColor: theme.accent + '26', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  verText: { color: theme.accent, fontWeight: '800', fontSize: 13 },
  fresh: { backgroundColor: theme.green + '26', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  freshText: { color: theme.green, fontWeight: '700', fontSize: 11 },
  title: { color: theme.txt, fontSize: 14, fontWeight: '600' },
  date: { color: theme.muted, fontSize: 12, marginLeft: 'auto' },
  item: { flexDirection: 'row', gap: 8 },
  icon: { fontSize: 13 },
  text: { color: theme.muted, fontSize: 13, flex: 1, lineHeight: 18 },
});
