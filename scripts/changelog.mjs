#!/usr/bin/env node
/**
 * Управление историей версий (packages/core/src/data/changelog.json).
 *
 *   node scripts/changelog.mjs add <added|improved|fixed> "текст записи"
 *       — добавить запись в «в разработке» (unreleased).
 *   node scripts/changelog.mjs release <версия> "заголовок релиза"
 *       — превратить накопленный unreleased в релиз (дата = сегодня).
 *   node scripts/changelog.mjs status
 *       — показать, что накоплено.
 *
 * Правь через этот скрипт, не руками — так формат остаётся валидным.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const FILE = join(dirname(fileURLToPath(import.meta.url)), '../packages/core/src/data/changelog.json');
const TYPES = ['added', 'improved', 'fixed'];

const read = () => JSON.parse(readFileSync(FILE, 'utf8'));
const write = (d) => writeFileSync(FILE, JSON.stringify(d, null, 2) + '\n');
const die = (m) => {
  console.error('changelog: ' + m);
  process.exit(1);
};

const [cmd, ...rest] = process.argv.slice(2);

if (cmd === 'add') {
  const [type, ...textParts] = rest;
  const text = textParts.join(' ').trim();
  if (!TYPES.includes(type)) die(`тип должен быть одним из: ${TYPES.join(', ')}`);
  if (!text) die('пустой текст записи');
  const d = read();
  d.unreleased = d.unreleased ?? [];
  d.unreleased.push({ type, text });
  write(d);
  console.log(`+ [${type}] ${text}`);
  console.log(`  «в разработке» теперь: ${d.unreleased.length} запис(ей).`);
} else if (cmd === 'release') {
  const [version, ...titleParts] = rest;
  const title = titleParts.join(' ').trim();
  if (!version) die('нужна версия, напр. 0.10.0');
  if (!title) die('нужен заголовок релиза');
  const d = read();
  if (!d.unreleased?.length) die('нечего релизить — «в разработке» пусто (сначала add).');
  const now = new Date();
  const date = [now.getDate(), now.getMonth() + 1, now.getFullYear()]
    .map((n, i) => (i < 2 ? String(n).padStart(2, '0') : n))
    .join('.');
  d.releases.unshift({ version, date, title, changes: d.unreleased });
  d.unreleased = [];
  write(d);
  console.log(`🎉 релиз v${version} «${title}» (${date}) — ${d.releases[0].changes.length} запис(ей).`);
} else if (cmd === 'status') {
  const d = read();
  console.log(`Опубликовано: v${d.releases[0]?.version} (${d.releases.length} релизов).`);
  console.log(`В разработке (unreleased): ${d.unreleased?.length ?? 0}`);
  for (const c of d.unreleased ?? []) console.log(`  • [${c.type}] ${c.text}`);
} else {
  die('команды: add <type> "текст" | release <версия> "заголовок" | status');
}
