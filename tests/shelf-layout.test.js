import test from 'node:test';
import assert from 'node:assert/strict';
import { COLLECTION } from '../src/library/collection.js';
import { BOX_SIZES, SHELF, SHELF_PLAN, bayRange, layoutShelf, shelfOrder } from '../src/room/shelf-layout.js';

const entries = shelfOrder(COLLECTION).map(entry => ({ id: entry.id, platform: entry.platform, pull: entry.playableId ? .023 : undefined }));
const extentX = placement => {
  const size = BOX_SIZES[COLLECTION.find(entry => entry.id === placement.id).platform];
  const c = Math.abs(Math.cos(placement.roll)), s = Math.abs(Math.sin(placement.roll));
  return [placement.x - (size.thickness / 2 * c + size.height / 2 * s), placement.x + (size.thickness / 2 * c + size.height / 2 * s)];
};

test('every collection box is placed exactly once', () => {
  const { placements } = layoutShelf(entries);
  assert.equal(placements.length, COLLECTION.length);
  assert.equal(new Set(placements.map(p => p.id)).size, COLLECTION.length);
});

test('the layout is deterministic and the seed changes the details', () => {
  assert.deepEqual(layoutShelf(entries), layoutShelf(entries));
  assert.notDeepEqual(layoutShelf(entries, { seed: 9 }).placements, layoutShelf(entries).placements);
});

test('boxes stay inside their bay and below the next board', () => {
  for (const placement of layoutShelf(entries).placements) {
    const [start, end] = bayRange(placement.bay);
    const [left, right] = extentX(placement);
    assert.ok(left >= start - 1e-9 && right <= end + 1e-9, `${placement.id} leaves its bay`);
    const ceiling = placement.row === 4 ? SHELF.top - SHELF.board : SHELF.levels[placement.row + 1] - SHELF.board;
    const size = BOX_SIZES[COLLECTION.find(entry => entry.id === placement.id).platform];
    const top = placement.pose === 'flat' ? placement.y + size.thickness / 2 : placement.y + size.height / 2;
    assert.ok(top < ceiling, `${placement.id} hits the board above`);
    assert.ok(-placement.z + size.width / 2 <= SHELF.depth, `${placement.id} sinks through the back panel`);
  }
});

test('standing and leaning boxes never overlap; flat ones rest on a run', () => {
  const { placements } = layoutShelf(entries);
  for (const slot of SHELF_PLAN) {
    const row = placements.filter(p => p.row === slot.row && p.bay === slot.bay);
    const standing = row.filter(p => p.pose !== 'flat').map(extentX).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < standing.length; i++) assert.ok(standing[i][0] >= standing[i - 1][1] - 1e-9, `overlap in row ${slot.row} bay ${slot.bay}`);
    for (const flat of row.filter(p => p.pose === 'flat')) {
      const [left, right] = extentX(flat);
      const under = row.filter(p => p.pose === 'upright' && p.x > left && p.x < right);
      assert.ok(under.length >= 3, 'a flat box needs several boxes underneath');
    }
  }
});

test('the shelf is not a perfect grid: it leans, lies flat and leaves room for other things', () => {
  const { placements, free, labels } = layoutShelf(entries);
  assert.ok(placements.some(p => p.pose === 'lean'));
  assert.ok(placements.some(p => p.pose === 'flat'));
  assert.ok(free.length >= 4);
  assert.ok(labels.length >= 3);
  const playable = COLLECTION.filter(entry => entry.playableId).map(entry => placements.find(p => p.id === entry.id));
  assert.ok(playable.every(p => p.row === 2), 'playable boxes share the eye-level tier');
});

test('a plan that does not match the collection is rejected', () => {
  assert.throws(() => layoutShelf(entries.slice(1)), /holds 67 boxes but 66/);
});
