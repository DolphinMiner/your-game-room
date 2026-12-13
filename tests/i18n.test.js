import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { locale, messages, readLocale, setLocale, t } from '../src/i18n/index.js';
import { COLLECTION, COLLECTION_BY_ID, localizeCollection, localizePersonal } from '../src/library/collection.js';
import { filterCollection } from '../src/library/journal.js';
import { GAME_INFO } from '../src/games/games.js';
import en from '../src/i18n/catalog.en.json' with { type: 'json' };
import zh from '../src/i18n/catalog.zh-CN.json' with { type: 'json' };

afterEach(() => {
  setLocale('en');
  localizeCollection();
});

test('English is the fallback, including when storage is blocked or corrupt', () => {
  assert.equal(readLocale(), 'en');
  assert.equal(setLocale('zh-CN'), false);
  assert.equal(t('html.library'), '卡带目录');
  setLocale('constructor');
  assert.equal(locale, 'en');
  assert.equal(t('html.library'), 'Library');
});

test('both translations have the same keys and placeholders', () => {
  const tokens = value => (value.match(/\{\d+\}/g) || []).sort();
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages['zh-CN']).sort());
  for (const [key, value] of Object.entries(messages.en)) {
    const translation = messages['zh-CN'][key];
    assert.ok(value.trim() && translation.trim(), key);
    assert.deepEqual(tokens(translation), tokens(value), key);
    assert.doesNotMatch(value, /\p{Script=Han}/u, key);
  }
  assert.equal(t('main.placed', '$& {1}'), '$& {1} is on your shelf. Click the case to pick it up.');
});

test('all literal translation keys in the UI and JavaScript exist', async () => {
  const src = new URL('../src/', import.meta.url);
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const required = Array.from(html.matchAll(/data-i18n[\w-]*="([^"]+)"/g), match => match[1]);
  for (const name of await readdir(src, { recursive: true })) {
    if (!name.endsWith('.js')) continue;
    const code = await readFile(new URL(name, src), 'utf8');
    for (const [, key] of code.matchAll(/\bt\(['"]([^'"]+)['"]/g)) required.push(key);
  }
  for (const key of required) assert.ok(Object.hasOwn(messages.en, key), key);
});

test('every catalog entry has complete metadata in both languages', () => {
  assert.deepEqual(Object.keys(en).sort(), COLLECTION.map(item => item.id).sort());
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort());
  for (const id of Object.keys(en)) {
    assert.deepEqual(Object.keys(zh[id]).sort(), Object.keys(en[id]).sort(), id);
    for (const value of Object.values(en[id])) assert.doesNotMatch(value, /\p{Script=Han}/u);
  }
});

test('switches preserve identity and search works across languages', () => {
  const entry = COLLECTION_BY_ID['pokemon-emerald'];
  const search = query => filterCollection(COLLECTION, {}, new Set(), 'all', query);
  assert.equal(search('绿宝石')[0], entry);
  assert.equal(entry.title, 'Pokémon Emerald');
  assert.match(GAME_INFO.lantern.controls, /Space/);
  setLocale('zh-CN');
  localizeCollection();
  assert.equal(search('emerald')[0], entry);
  assert.equal(entry.title, '宝可梦 绿宝石');
  assert.match(entry.saveHint, /存档|保存/);
  assert.match(GAME_INFO.lantern.controls, /空格/);
});

test('personal names, notes and save identities survive locale changes', () => {
  const mine = { id: 'local-demo', personal: true, catalogId: 'pokemon-emerald', title: 'My copy', notes: '第 3 关' };
  const automatic = { ...mine, title: 'Pokémon Emerald' };
  setLocale('zh-CN');
  assert.equal(localizePersonal(automatic).title, '宝可梦 绿宝石');
  localizePersonal(mine);
  assert.equal(mine.title, 'My copy');
  assert.equal(mine.notes, '第 3 关');
  assert.equal(mine.id, 'local-demo');
});
