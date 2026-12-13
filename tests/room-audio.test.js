import test from 'node:test';
import assert from 'node:assert/strict';
import { cricketPattern, readSoundPreference, writeSoundPreference } from '../src/room/room-audio.js';

const memoryStorage = () => { const values = new Map(); return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) }; };

test('sound starts on and remembers the visitor choice', () => {
  const storage = memoryStorage();
  assert.equal(readSoundPreference(storage), true);
  writeSoundPreference(false, storage);
  assert.equal(readSoundPreference(storage), false);
  writeSoundPreference(true, storage);
  assert.equal(readSoundPreference(storage), true);
});

test('blocked storage falls back to sound on without throwing', () => {
  const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal(readSoundPreference(blocked), true);
  assert.doesNotThrow(() => writeSoundPreference(false, blocked));
});

test('cricket chirps arrive in short, irregular, non-overlapping groups', () => {
  let seed = 3;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const groups = cricketPattern(random, 0, 30);
  assert.ok(groups.length > 12 && groups.length < 45);
  for (const [i, group] of groups.entries()) {
    assert.ok(group.pulses >= 3 && group.pulses <= 4);
    assert.ok(group.frequency > 4000 && group.frequency < 5000);
    if (i) assert.ok(group.at - groups[i - 1].at >= .75);
    assert.ok(group.pulses * group.gap < .2);
  }
});
