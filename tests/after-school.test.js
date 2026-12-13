import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { COLLECTION } from '../src/library/collection.js';
import { filterCollection, tvFraming, playTime, volumeLevel } from '../src/library/journal.js';
import { moveLetter, startSummer, summerInput, toggleLights } from '../src/games/summer-games.js';
import { transition } from '../src/state.js';
import { personalBox } from '../src/player/gba-cartridge.js';

test('volume settings accept mute, clamp levels and recover missing entries in old journals', () => {
  assert.equal(volumeLevel(0, 65), 0);
  assert.equal(volumeLevel(110, 65), 100);
  assert.equal(volumeLevel(-9, 65), 0);
  assert.equal(volumeLevel(undefined, 65), 65);
  assert.equal(volumeLevel('loud', 60), 60);
});

test('directory distinguishes ready boxes, imports, favorites, notes and history', () => {
  const records = { lantern: { favorite: true, note: '巷口的灯', last: 12 }, snake: { last: 48 } };
  const filter = (tab, q = '') =>
    filterCollection(COLLECTION, records, new Set(['pokemon-ruby']), tab, q).map((e) => e.id);
  assert.equal(filter('play').length, 8);
  assert.deepEqual(filter('mine'), ['pokemon-ruby']);
  assert.deepEqual(filter('star', 'lantern 巷口'), ['lantern']);
  assert.deepEqual(filter('recent'), ['snake', 'lantern']);
  assert.deepEqual(filter('play', 'axv'), ['pokemon-ruby']);
  assert.deepEqual(filter('play', 'nds'), []);
  assert.equal(playTime(60), '1 min');
});

test('restoring a cartridge does not start it or imply live game progress', () => {
  const room = { phase: 'room', id: null };
  for (const id of ['missing', 'pokemon-ruby', '__proto__'])
    assert.equal(transition(room, { type: 'RESTORE', id }), room);
  const parked = transition(room, { type: 'RESTORE', id: 'pokemon-ruby', imported: true });
  assert.equal(parked.phase, 'parked');
  assert.equal(transition(parked, { type: 'START' }), parked);
  assert.equal(transition(parked, { type: 'POWER' }).phase, 'booting');
  assert.equal(transition(parked, { type: 'EJECT' }).phase, 'ejecting');
});

test('personal cartridge identity follows content, not filenames', async () => {
  const bytes = await readFile(new URL('../public/games/apotris/apotris.gba', import.meta.url));
  const read = (name) => personalBox(new File([bytes], name));
  const first = await read('Summer.gba'),
    second = await read('冬天.GBA');
  assert.match(first.box.id, /^local-[a-f0-9]{64}$/);
  assert.equal(second.box.id, first.box.id);
  assert.equal(second.box.title, '冬天');
  assert.deepEqual(first.bytes, new Uint8Array(bytes));
  await assert.rejects(read('no.zip'), /gba/);
  await assert.rejects(personalBox(new File(['x'], 'short.gba')), /Incomplete/);
});

test('portrait screen clears controls and landscape fits between thumbs', () => {
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [844, 390],
    [568, 320],
    [1024, 768],
  ]) {
    const { distance, shift, fov } = tvFraming(width, height, true);
    const pixels = height / (2 * (distance - 0.08) * Math.tan((fov * Math.PI) / 360));
    assert.ok(fov >= 32 && fov <= 78);
    assert.ok(height / 2 - (shift + 0.47) * pixels > 54);
    if (width <= height) assert.ok(height / 2 + (0.47 - shift) * pixels < height - 239);
    else assert.ok((width - 1.29 * pixels) / 2 > 152);
  }
});

test('lantern crosses stay in bounds and cancel when toggled twice', () => {
  const off = Array(9).fill(false);
  assert.deepEqual(toggleLights(off, 2), [false, true, true, false, false, true, false, false, false]);
  for (let i = 0; i < 9; i++) assert.deepEqual(toggleLights(toggleLights(off, i), i), off);
});
test('all three lantern puzzles can be solved with the keyboard', () => {
  const game = startSummer('lantern');
  let score = 0,
    won = false;
  for (const key of 'sLUsRRDsLDsUsDLsRsDsRs') {
    const change = summerInput(
      'lantern',
      game,
      { s: ' ', U: 'arrowup', D: 'arrowdown', L: 'arrowleft', R: 'arrowright' }[key],
    );
    if (change?.score) {
      score += change.score;
      won = change.won;
    }
  }
  assert.ok(won);
  assert.equal(score, 1380);
});
test('post ignores repeated delivery, reverses at edges and finishes on eight hits', () => {
  const game = startSummer('post');
  assert.equal(summerInput('post', game, ' ').miss, true);
  assert.equal(summerInput('post', game, ' '), undefined);
  moveLetter(game, 3);
  assert.equal(game.dir, -1);
  for (let i = 0; i < 8; i++) {
    moveLetter(game, 0.4);
    game.x = game.target;
    const hit = summerInput('post', game, ' ');
    assert.equal(hit.won, i === 7);
    assert.equal(hit.score, 150);
  }
});
