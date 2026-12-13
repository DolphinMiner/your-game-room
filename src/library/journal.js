import { t, locale } from '../i18n/index.js';
const KEY = 'your-game-room:journal:1';
export const defaults = {
  time: 'dusk',
  lamp: 'warm',
  deskLamp: true,
  weather: 'clear',
  gameVolume: 65,
  roomVolume: 65,
  rug: 'brick',
  shell: 'ivory',
  display: 'large',
  filter: 'clear',
  quality: 'balanced',
  pad: 'normal',
};
export function volumeLevel(value, fallback) {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : fallback;
}
export function readJournal() {
  let data;
  try {
    data = JSON.parse(localStorage.getItem(KEY));
  } catch {
    /* Storage is optional. */
  }
  const settings = { ...defaults, ...data?.settings };
  // Ignore retired station settings without resetting the rest of an existing journal.
  delete settings.radio;
  delete settings.radioVolume;
  for (const key of ['gameVolume', 'roomVolume'])
    settings[key] = volumeLevel(settings[key], defaults[key]);
  return {
    settings,
    records: Object.assign(Object.create(null), data?.records),
    inserted: data?.inserted || null,
    visited: !!data?.visited,
  };
}
export function writeJournal(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
export function playTime(seconds = 0) {
  if (seconds > 0 && seconds < 1) return t('journal.short');
  return seconds < 60 ? Math.floor(seconds) + t('journal.sec') : Math.floor(seconds / 60) + t('journal.min');
}
export function stamp(date) {
  return new Date(date).toLocaleString(locale, {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
export function filterCollection(entries, records, imported, filter, query) {
  const words = query.trim().toLowerCase().split(/\s+/);
  return entries
    .filter((entry) => {
      const record = records[entry.id] || {};
      const own = imported.has(entry.id);
      const ready = entry.playableId || own;
      if (
        (filter === 'play' && !ready) ||
        (filter === 'mine' && !own) ||
        (filter === 'star' && !record.favorite) ||
        (filter === 'recent' && !record.last)
      )
        return false;
      const haystack = [
        entry.title,
        entry.englishTitle,
        ...(entry.aliases || []),
        entry.genre,
        entry.platform,
        entry.gameCode,
        entry.personal && entry.year,
        own && t('journal.mine'),
        ready && t('journal.play'),
        entry.platform === 'ORIGINAL' && t('journal.original'),
        record.favorite && t('journal.favorite'),
        record.note,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return words.every((word) => haystack.includes(word));
    })
    .sort((a, b) => {
      const ra = records[a.id] || {},
        rb = records[b.id] || {};
      if (filter === 'recent') return rb.last - ra.last;
      return (
        Number(!!rb.favorite) - Number(!!ra.favorite) ||
        Number(!!b.personal) - Number(!!a.personal) ||
        (b.addedAt || 0) - (a.addedAt || 0) ||
        Number(!!(b.playableId || imported.has(b.id))) - Number(!!(a.playableId || imported.has(a.id)))
      );
    });
}

// Leave room for both thumb zones, including after an orientation change.
export function tvFraming(width, height, touch) {
  const landscape = touch && width > height;
  const available = landscape ? Math.max(0.26, 1 - 348 / width) : 0.9;
  const halfHeight = Math.max(0.72, 0.69 / ((available * width) / height));
  const distance = Math.max(2.15, halfHeight / Math.tan((37 * Math.PI) / 180) + 0.08);
  // Keep the bottom edge of the glass above the shoulder buttons on compact phones.
  const centerY =
    touch && !landscape
      ? Math.min(height / 2, height - 250 - (height * 0.515) / (2 * halfHeight))
      : height / 2;
  const shift = Math.max(0, (0.5 - centerY / height) * halfHeight * 2);
  return { distance, shift, fov: Math.max(32, (Math.atan(halfHeight / (distance - 0.08)) * 360) / Math.PI) };
}
