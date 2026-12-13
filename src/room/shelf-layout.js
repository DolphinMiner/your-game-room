// Boxes keep real retail proportions but are shown about three times life size, like a
// collector's display wall, so every spine reads from across the room.
export const BOX_SCALE = 3;
const life = metres => metres * BOX_SCALE;
export const BOX_SIZES = {
  GBA: { width: life(.1375), height: life(.142), thickness: life(.03) },
  ORIGINAL: { width: life(.1375), height: life(.142), thickness: life(.03) },
  NDS: { width: life(.136), height: life(.124), thickness: life(.0145) }
};

// A two-bay display bookcase; `levels` are the top surfaces of the five boards.
export const SHELF = { width: 2.7, depth: .56, side: .04, divider: .04, board: .035, levels: [.15, .75, 1.35, 1.95, 2.55], top: 3.13 };

// Reading order: top tier first, left bay then right. Uneven counts leave room for the
// things people actually keep beside games; the free segments are reported for props.
export const SHELF_PLAN = [
  { row: 4, bay: 0, count: 12, label: 'shelf-layout.pokemon' },
  { row: 4, bay: 1, count: 8 },
  { row: 3, bay: 0, count: 11, finish: 'flat' },
  { row: 3, bay: 1, count: 0 },
  { row: 2, bay: 0, count: 11, finish: 'lean', label: 'shelf-layout.play' },
  { row: 2, bay: 1, count: 13, label: 'shelf-layout.ff' },
  { row: 1, bay: 0, count: 12, label: 'DS' },
  { row: 1, bay: 1, count: 0 },
  { row: 0, bay: 0, count: 0 },
  { row: 0, bay: 1, count: 0 }
];

// Playable boxes sit together at chest height, between the two halves of the archive.
export function shelfOrder(collection) {
  const playable = collection.filter(entry => entry.playableId), archive = collection.filter(entry => !entry.playableId);
  return [...archive.slice(0, 31), ...playable, ...archive.slice(31)];
}

export function bayRange(bay, shelf = SHELF) {
  return bay === 0 ? [-shelf.width / 2 + shelf.side, -shelf.divider / 2] : [shelf.divider / 2, shelf.width / 2 - shelf.side];
}

// Horizontal half-extent and centre height of a box tilted by `angle` around the spine axis.
function tilted(size, angle) {
  const c = Math.cos(angle), s = Math.abs(Math.sin(angle));
  return { halfX: size.thickness / 2 * c + size.height / 2 * s, halfY: size.thickness / 2 * s + size.height / 2 * c };
}

/**
 * Places every entry on the shelf; `pull` is in life-size metres. Coordinates are relative
 * to the shelf: x from its centre, y from the floor, z from the front edge (negative is further in).
 * `roll` turns the box around the room-facing spine axis; positive tips its top to the left.
 */
export function layoutShelf(entries, { plan = SHELF_PLAN, shelf = SHELF, seed = 174 } = {}) {
  let state = seed >>> 0;
  const random = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
  const total = plan.reduce((sum, slot) => sum + slot.count, 0);
  if (total !== entries.length) throw new Error(`Shelf plan holds ${total} boxes but ${entries.length} were given.`);
  const placements = [], free = [], labels = [];
  let cursor = 0;
  for (const slot of plan) {
    const group = entries.slice(cursor, cursor += slot.count);
    const [start, end] = bayRange(slot.bay, shelf), board = shelf.levels[slot.row];
    const finish = group.length > 5 ? slot.finish : null;
    const upright = finish ? group.slice(0, -1) : group;
    const runWidth = upright.reduce((sum, entry) => sum + BOX_SIZES[entry.platform].thickness + life(.003), 0);
    let x = slot.align === 'right' ? end - life(.005) - runWidth : start + life(.005);
    const runStart = x;
    for (const entry of upright) {
      const size = BOX_SIZES[entry.platform];
      const gap = life(.0012) + random() * life(.0017) + (random() < .1 ? life(.0033) : 0);
      x += gap / 2;
      placements.push({
        id: entry.id, row: slot.row, bay: slot.bay, pose: 'upright',
        x: x + size.thickness / 2, y: board + size.height / 2,
        z: -size.width / 2 - life(.01) - random() * life(.018) + life(entry.pull ?? (random() < .12 ? .01 + random() * .012 : 0)),
        yaw: (random() - .5) * .05, roll: (random() - .5) * .012
      });
      x += size.thickness + gap / 2;
    }
    const runEnd = x;
    if (finish === 'lean') {
      const entry = group.at(-1), size = BOX_SIZES[entry.platform], angle = .22 + random() * .1;
      const { halfX, halfY } = tilted(size, angle);
      placements.push({ id: entry.id, row: slot.row, bay: slot.bay, pose: 'lean', x: runEnd + halfX + life(.001), y: board + halfY, z: -size.width / 2 - life(.017), yaw: (random() - .5) * .04, roll: angle });
      x = runEnd + halfX * 2 + life(.002);
    } else if (finish === 'flat') {
      const entry = group.at(-1), size = BOX_SIZES[entry.platform];
      const support = Math.min(...upright.map(item => BOX_SIZES[item.platform].height));
      const centre = runStart + (runEnd - runStart) * (.35 + random() * .3);
      placements.push({ id: entry.id, row: slot.row, bay: slot.bay, pose: 'flat', x: centre, y: board + support + size.thickness / 2 + life(.001), z: -size.width / 2 - life(.005), yaw: (random() - .5) * .14, roll: -Math.PI / 2 });
    }
    if (slot.label) labels.push({ row: slot.row, bay: slot.bay, text: slot.label, x: (start + end) / 2 + (random() - .5) * life(.1) });
    const gapStart = slot.align === 'right' ? start : x, gapEnd = slot.align === 'right' ? runStart : end;
    if (gapEnd - gapStart > life(.07)) free.push({ row: slot.row, bay: slot.bay, x0: gapStart, x1: gapEnd, y: board });
  }
  return { placements, free, labels };
}
