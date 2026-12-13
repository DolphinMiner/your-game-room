import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catalogMatch, prepareBox, catalogCover, coverSource, PER_PAGE, shelfSlot } from '../src/library/case-art.js';

test('personal case borrows the catalog artwork without changing its identity or original name', () => {
  const box = Object.freeze({
    id: 'local-0123',
    title: 'my copy',
    year: 'BPEE',
    gameCode: 'BPE',
    personal: true,
  });
  const draft = prepareBox(box);
  assert.equal(draft.id, box.id);
  assert.equal(draft.year, 'BPEE');
  assert.equal(draft.catalogId, 'pokemon-emerald');
  assert.equal(draft.title, 'Pokémon Emerald');
  assert.equal(coverSource(draft), '');
  assert.equal(catalogCover(draft.catalogId, new Set(['pokemon-emerald.jpg'])), '/covers/web/pokemon-emerald.jpg');
  assert.equal(coverSource({ ...draft, generated: true }), '');
  assert.equal(coverSource({ ...draft, generated: true, cover: 'my image' }), 'my image');
});

test('ambiguous and unknown game codes keep their own label and use generated artwork', () => {
  for (const gameCode of ['BGN', 'ZZZ', undefined]) {
    assert.equal(catalogMatch(gameCode), null);
    const box = { gameCode, title: '我的卡带' };
    const draft = prepareBox(box);
    assert.deepEqual(draft, box);
    assert.notEqual(draft, box);
    assert.equal(coverSource(draft), '');
  }
});

test('each shelf page has two rows of distinct slots and the seventh box starts a new page', () => {
  assert.equal(PER_PAGE, 6);
  const slots = Array.from({ length: PER_PAGE }, (_, index) => shelfSlot(index));
  assert.equal(new Set(slots.map(({ y, z }) => y + '/' + z)).size, PER_PAGE);
  assert.equal(new Set(slots.map(({ y }) => y)).size, 2);
  for (const [index, slot] of slots.entries()) {
    assert.equal(slot.page, 0);
    assert.deepEqual(shelfSlot(index + PER_PAGE), { ...slot, page: 1 });
  }
});
