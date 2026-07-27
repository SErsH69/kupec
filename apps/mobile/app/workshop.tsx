import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { buildCraftTree, computeRecipes, money, type CraftNode, type CraftResult } from '@kupec/core';
import { useMarket } from '../lib/market';
import { theme } from '../lib/theme';

export default function Workshop() {
  const { items, loading, loaded, error, load, server } = useMarket();
  const recipes = useMemo(
    () =>
      computeRecipes(items)
        .filter((r) => !r.outUnknown && r.profit != null)
        .sort((a, b) => (b.perHour ?? 0) - (a.perHour ?? 0)),
    [items],
  );

  const header = (
    <View style={{ gap: 10, marginBottom: 8 }}>
      <Pressable style={styles.loadBtn} onPress={load}>
        <Text style={styles.loadText}>🔄 Загрузить с сервера ({server})</Text>
      </Pressable>
      {loading && <ActivityIndicator color={theme.accent} />}
      {error && <Text style={styles.err}>{error}</Text>}
      {recipes.length > 0 && (
        <Text style={styles.hint}>Нажми на рецепт — дерево «крафтить или купить» по каждому ингредиенту.</Text>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={recipes}
        keyExtractor={(r) => r.out}
        contentContainerStyle={{ padding: 12, paddingBottom: 40 }}
        ListHeaderComponent={header}
        renderItem={({ item: r }) => <RecipeCard r={r} items={items} />}
        ListEmptyComponent={
          !loading ? (
            <Text style={styles.empty}>{loaded ? 'Нет рецептов с ценой.' : 'Загрузи рынок — посчитаю крафт.'}</Text>
          ) : null
        }
      />
    </View>
  );
}

function RecipeCard({ r, items }: { r: CraftResult; items: Parameters<typeof buildCraftTree>[1] }) {
  const [open, setOpen] = useState(false);
  const tree = useMemo(() => (open ? buildCraftTree(r.out, items) : null), [open, r.out, items]);
  const save = tree && tree.market != null && tree.craft != null ? tree.market - tree.craft : null;

  return (
    <View style={styles.card}>
      <Pressable style={styles.cardHead} onPress={() => setOpen((o) => !o)}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.name} numberOfLines={1}>
            {open ? '▾ ' : '▸ '}
            {r.out}
          </Text>
          <Text style={styles.sub}>
            себест. {money(r.cost)} · {money(r.perHour)}/ч
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.profit, { color: (r.profit ?? 0) >= 0 ? theme.green : theme.red }]} numberOfLines={1}>
            {money(r.profit)}
          </Text>
          <Text style={styles.sub}>ROI {r.roi != null ? `${r.roi.toFixed(0)}%` : '—'}</Text>
        </View>
      </Pressable>

      {open && tree && (
        <View style={styles.tree}>
          <Text style={styles.treeHead}>
            крафт {tree.craft != null ? money(tree.craft) : '—'}/шт · рынок{' '}
            {tree.market != null ? money(tree.market) : '—'}/шт
            {save != null && (
              <Text style={{ color: save > 0 ? theme.green : theme.amber, fontWeight: '700' }}>
                {save > 0 ? `  → крафт дешевле на ${money(save)}` : '  → выгоднее купить'}
              </Text>
            )}
          </Text>
          {tree.children.map((c, i) => (
            <TreeRow key={c.name + i} node={c} depth={0} />
          ))}
        </View>
      )}
    </View>
  );
}

function TreeRow({ node, depth }: { node: CraftNode; depth: number }) {
  const [open, setOpen] = useState(depth === 0 && node.via === 'craft');
  const canExpand = node.craftable && node.children.length > 0;
  const total = node.best != null ? node.best * node.need : null;
  const viaColor = node.via === 'craft' ? theme.accent2 : node.via === 'market' ? theme.muted : theme.amber;
  return (
    <>
      <Pressable
        style={[styles.row, { paddingLeft: depth * 14 }]}
        onPress={() => canExpand && setOpen((o) => !o)}
      >
        <Text style={[styles.rowCaret, !canExpand && { opacity: 0.25 }]}>{canExpand ? (open ? '▾' : '▸') : '·'}</Text>
        <Text style={styles.rowName} numberOfLines={1}>
          {node.name} <Text style={styles.rowQty}>×{node.need}</Text>
        </Text>
        <Text style={[styles.via, { color: viaColor }]}>
          {node.via === 'craft' ? 'крафт' : node.via === 'market' ? 'купить' : 'нет'}
        </Text>
        <Text style={styles.rowTotal} numberOfLines={1}>
          {total != null ? money(total) : '—'}
        </Text>
      </Pressable>
      {open && canExpand && node.children.map((c, i) => <TreeRow key={c.name + i} node={c} depth={depth + 1} />)}
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bg },
  loadBtn: { backgroundColor: theme.accent, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  loadText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  err: { color: theme.red, textAlign: 'center' },
  hint: { color: theme.muted, fontSize: 11 },
  empty: { color: theme.muted, textAlign: 'center', marginTop: 32 },
  card: { backgroundColor: theme.surface, borderRadius: 12, borderWidth: 1, borderColor: theme.line, marginBottom: 10, overflow: 'hidden' },
  cardHead: { flexDirection: 'row', alignItems: 'center', padding: 12 },
  name: { color: theme.txt, fontSize: 15, fontWeight: '600' },
  sub: { color: theme.muted, fontSize: 12, marginTop: 2 },
  profit: { fontWeight: '700', fontSize: 15 },
  tree: { backgroundColor: theme.bg, paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  treeHead: { color: theme.muted, fontSize: 11, marginBottom: 4, lineHeight: 16 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5, gap: 6 },
  rowCaret: { color: theme.muted, fontSize: 11, width: 12 },
  rowName: { color: theme.txt, fontSize: 12, flex: 1 },
  rowQty: { color: theme.muted },
  via: { fontSize: 11, width: 46, textAlign: 'center' },
  rowTotal: { color: theme.txt, fontSize: 12, fontWeight: '600', width: 78, textAlign: 'right' },
});
