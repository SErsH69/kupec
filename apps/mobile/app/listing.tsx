import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, Pressable, View } from 'react-native';
import { groupInt, money } from '@kupec/core';
import { useMarket } from '../lib/market';
import { theme } from '../lib/theme';

type Kind = 'sell' | 'buy' | 'trade';
const KIND_LABEL: Record<Kind, string> = { sell: 'ПРОДАЮ', buy: 'КУПЛЮ', trade: 'ОБМЕН' };

const ACCENTS = ['#34d399', '#4f8cff', '#fbbf24', '#f472b6'];

export default function Listing() {
  const { rows, server } = useMarket();
  const [kind, setKind] = useState<Kind>('sell');
  const [item, setItem] = useState('');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState('');
  const [contact, setContact] = useState('');
  const [note, setNote] = useState('');
  const [accent, setAccent] = useState(ACCENTS[0]!);

  const marketAvg = useMemo(() => {
    const q = item.trim().toLowerCase();
    if (!q) return null;
    const r = rows.find((x) => x._path === 'items' && x.name.toLowerCase() === q);
    return r?.avg && r.avg > 0 ? r.avg : null;
  }, [rows, item]);

  const priceNum = Number(price.replace(/[^\d]/g, '')) || 0;
  const qtyNum = Number(qty.replace(/[^\d]/g, '')) || 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 40 }}>
      <View style={styles.note}>
        <Text style={styles.noteText}>
          Собери объявление для продажи/покупки и <Text style={{ color: theme.txt }}>сделай скриншот
          карточки</Text> ниже — кидай в игровой чат или Discord. Если товар есть на рынке — подскажем
          среднюю цену.
        </Text>
      </View>

      {/* Превью-баннер (скриншоть его) */}
      <View style={[styles.banner, { borderColor: accent }]}>
        <View style={styles.bannerTop}>
          <View style={[styles.badge, { backgroundColor: accent }]}>
            <Text style={styles.badgeText}>{KIND_LABEL[kind]}</Text>
          </View>
          <Text style={styles.server}>{server}</Text>
        </View>
        <Text style={styles.itemName} numberOfLines={2}>
          {item || 'Название товара'}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 6 }}>
          <Text style={[styles.price, { color: accent }]}>{priceNum > 0 ? `$${groupInt(priceNum)}` : '$—'}</Text>
          <Text style={styles.priceSub}>/ шт{qtyNum > 0 ? ` · ${groupInt(qtyNum)} шт` : ''}</Text>
        </View>
        {contact.trim() ? <Text style={styles.contact}>📞 {contact.trim()}</Text> : null}
        {note.trim() ? <Text style={styles.noteLine}>{note.trim()}</Text> : null}
        <Text style={styles.footer}>kupec · аналитика маркета</Text>
      </View>

      {/* Форма */}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['sell', 'buy', 'trade'] as Kind[]).map((k) => (
          <Pressable key={k} style={[styles.kindBtn, k === kind && styles.kindOn]} onPress={() => setKind(k)}>
            <Text style={[styles.kindText, k === kind && { color: theme.accent2, fontWeight: '700' }]}>
              {KIND_LABEL[k]}
            </Text>
          </Pressable>
        ))}
      </View>

      <TextInput style={styles.field} placeholder="Товар (название)" placeholderTextColor={theme.muted} value={item} onChangeText={setItem} />
      <TextInput style={styles.field} placeholder="Цена за штуку, $" placeholderTextColor={theme.muted} keyboardType="numeric" value={price} onChangeText={setPrice} />
      {marketAvg != null && (
        <Pressable onPress={() => setPrice(String(Math.round(marketAvg)))}>
          <Text style={styles.suggest}>рынок ~{money(marketAvg)} — подставить</Text>
        </Pressable>
      )}
      <TextInput style={styles.field} placeholder="Количество (необязательно)" placeholderTextColor={theme.muted} keyboardType="numeric" value={qty} onChangeText={setQty} />
      <TextInput style={styles.field} placeholder="Контакт (Discord / номер в игре)" placeholderTextColor={theme.muted} value={contact} onChangeText={setContact} />
      <TextInput style={styles.field} placeholder="Заметка (необязательно)" placeholderTextColor={theme.muted} value={note} onChangeText={setNote} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Text style={{ color: theme.muted, fontSize: 12 }}>Цвет:</Text>
        {ACCENTS.map((a) => (
          <Pressable
            key={a}
            onPress={() => setAccent(a)}
            style={[styles.dot, { backgroundColor: a, borderColor: accent === a ? theme.txt : 'transparent' }]}
          />
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bg },
  note: { backgroundColor: theme.accent + '14', borderRadius: 10, borderWidth: 1, borderColor: theme.accent + '40', padding: 10 },
  noteText: { color: theme.muted, fontSize: 11, lineHeight: 16 },
  banner: { backgroundColor: '#0f1420', borderRadius: 16, borderWidth: 3, padding: 18, gap: 2 },
  bannerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 5 },
  badgeText: { color: '#0f1420', fontSize: 15, fontWeight: '800' },
  server: { color: '#8a93a6', fontSize: 13, fontWeight: '600' },
  itemName: { color: '#eef2f8', fontSize: 30, fontWeight: '800', marginTop: 12 },
  price: { fontSize: 38, fontWeight: '900' },
  priceSub: { color: '#8a93a6', fontSize: 14 },
  contact: { color: '#c7cedb', fontSize: 15, fontWeight: '600', marginTop: 10 },
  noteLine: { color: '#8a93a6', fontSize: 13, marginTop: 4 },
  footer: { color: '#5b6474', fontSize: 12, fontWeight: '600', marginTop: 14 },
  kindBtn: { flex: 1, borderWidth: 1, borderColor: theme.line, borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  kindOn: { backgroundColor: theme.accent + '26', borderColor: theme.accent },
  kindText: { color: theme.muted, fontSize: 13 },
  field: {
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.line, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10, color: theme.txt, fontSize: 14,
  },
  suggest: { color: theme.accent2, fontSize: 12, marginTop: -4 },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2 },
});
