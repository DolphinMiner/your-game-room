import metadata from './catalog.json' with { type: 'json' };
import english from '../i18n/catalog.en.json' with { type: 'json' };
import chinese from '../i18n/catalog.zh-CN.json' with { type: 'json' };
import { locale, t } from '../i18n/index.js';

const catalogs = { en: english, 'zh-CN': chinese };
export const COLLECTION = metadata.map(entry => ({
  ...entry,
  ...catalogs[locale][entry.id],
  aliases: [english[entry.id].title, chinese[entry.id].title, english[entry.id].genre, chinese[entry.id].genre],
}));
export const COLLECTION_BY_ID = Object.fromEntries(COLLECTION.map(game => [game.id, game]));

// Personal cases keep their file identity and any name or notes supplied by the player.
export function localizePersonal(box) {
  const match = catalogs[locale][box.catalogId];
  if (match) {
    const names = Object.values(catalogs).map(catalog => catalog[box.catalogId].title);
    if (box.customTitle === false || (box.customTitle == null && names.includes(box.title))) box.title = match.title;
    box.genre = match.genre;
    box.description = match.description;
    box.saveHint = match.saveHint;
  } else {
    box.genre = t('gba-cartridge.mine');
    box.description = t('gba-cartridge.private');
  }
  return box;
}

export function localizeCollection() {
  for (const entry of COLLECTION) {
    if (entry.personal) localizePersonal(entry);
    else Object.assign(entry, catalogs[locale][entry.id]);
  }
}
