const mapping = [
  ' ',
  'x',
  'pause',
  'view',
  'q',
  'e',
  null,
  null,
  'Shift',
  'Enter',
  null,
  null,
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
];

export function buttonsFor(pad, swap) {
  const keys = new Set();
  mapping.forEach((key, i) => {
    if (key && pad.buttons[i]?.pressed) keys.add(swap && i < 2 ? mapping[1 - i] : key);
  });
  const [x, y] = pad.axes;
  if (x < -0.5) keys.add('ArrowLeft');
  if (x > 0.5) keys.add('ArrowRight');
  if (y < -0.5) keys.add('ArrowUp');
  if (y > 0.5) keys.add('ArrowDown');
  return keys;
}

// Edge-trigger all actions so holding a button never toggles a view twice.
// Ignore buttons already down while returning from menus or a background tab.
export function createPad({ input, toggle, view, disconnect }) {
  let previous = new Set(),
    used = false,
    index = null,
    enabled = false;
  return function poll(available, playing, gba, swap) {
    if (!available && !enabled) return;
    let pad = null;
    if (available) {
      try {
        pad = Array.from(navigator.getGamepads?.() || []).find(
          (p) => p?.connected && p.mapping === 'standard',
        );
      } catch {
        /* Embedders may disable gamepad access. */
      }
    }
    const next = pad ? buttonsFor(pad, swap) : new Set();
    const changed = index !== null && pad?.index !== index;
    for (const key of previous) if (!next.has(key) || changed) input(key, false);
    const lost = changed && available && playing && used;
    if (!available || changed) used = false;
    if (lost) disconnect();
    else if (enabled && available && !changed) {
      for (const key of next) {
        if (previous.has(key)) continue;
        used = true;
        if (key === 'view') view();
        else if (
          key === 'pause' ||
          (key === 'Enter' && !gba) ||
          (!playing && (key === ' ' || key === 'Enter'))
        ) {
          toggle();
          break;
        } else if (playing) input(key, true);
      }
    }
    index = pad?.index ?? null;
    previous = next;
    enabled = available;
  };
}
