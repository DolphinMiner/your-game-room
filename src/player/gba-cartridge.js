import { t } from '../i18n/index.js';
// Header layout/recognition: https://github.com/mgba-emu/mgba/blob/master/src/gba/gba.c
// Fixed fields, logo and complement: https://github.com/devkitPro/gba-tools/blob/master/src/gbafix.c
const GBA_LOGO = Uint8Array.from(
  ('24 FF AE 51 69 9A A2 21 3D 84 82 0A 84 E4 09 AD '
  + '11 24 8B 98 C0 81 7F 21 A3 52 BE 19 93 09 CE 20 '
  + '10 46 4A 4A F8 27 31 EC 58 C7 E8 33 82 E3 CE BF '
  + '85 F4 DF 94 CE 4B 09 C1 94 56 8A C0 13 72 A7 FC '
  + '9F 84 4D 73 A3 CA 9A 61 58 97 A3 27 FC 03 98 76 '
  + '23 1D C7 61 03 04 AE 56 BF 38 84 00 40 A7 0E FD '
  + 'FF 52 FE 03 6F 95 30 F1 97 FB C0 85 60 D6 80 25 '
  + 'A9 63 BE 03 01 4E 38 E2 F9 A2 34 FF BB 3E 03 44 '
  + '78 00 90 CB 88 11 3A 94 65 C0 7C 63 87 F0 3C AF '
  + 'D6 25 E4 8B 38 0A AC 72 21 D4 F8 07').split(' '), hex => parseInt(hex, 16),
);
const languages = () => ({ J: t('gba-cartridge.ja'), E: t('gba-cartridge.en'), D: t('gba-cartridge.de'), F: t('gba-cartridge.fr'), I: t('gba-cartridge.it'), S: t('gba-cartridge.es'), P: t('gba-cartridge.eu'), C: t('gba-cartridge.zh') });
const MIB = 1024 * 1024;
const DB_NAME = 'after-school-cartridges';
const STORE_NAME = 'roms';

/**
 * Checks a dump against one collection box: the GBA header is intact and its game code
 * starts with the box's three-letter title code. Says nothing about authenticity, game
 * content or whether a translation boots. `cartridge` is { title, gameCode }.
 */
export function validateGbaRom(bytes, cartridge) {
  if (!(bytes instanceof Uint8Array)) throw new Error(t('gba-cartridge.bytes'));
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    throw new Error(t('gba-cartridge.archive'));
  }
  if (bytes.byteLength < MIB / 4) throw new Error(t('gba-cartridge.short'));
  if (bytes.byteLength > 32 * MIB) throw new Error(t('gba-cartridge.large'));
  if (bytes[3] !== 0xea || bytes[0xb2] !== 0x96
    || bytes[0xb3] !== 0 || bytes[0xb4] !== 0
    || bytes.subarray(0xb5, 0xbc).some(value => value !== 0)
    || bytes[0xbe] !== 0 || bytes[0xbf] !== 0
    || GBA_LOGO.some((value, index) => bytes[index + 4] !== value)) {
    throw new Error(t('gba-cartridge.header'));
  }
  let complement = -0x19;
  for (let offset = 0xa0; offset < 0xbd; offset += 1) complement -= bytes[offset];
  if ((complement & 0xff) !== bytes[0xbd]) {
    throw new Error(t('gba-cartridge.checksum'));
  }
  const gameCode = String.fromCharCode(...bytes.subarray(0xac, 0xb0));
  const title = String.fromCharCode(...bytes.subarray(0xa0, 0xac))
    .replace(/[^\x20-\x7e]/g, '').trim();
  if (!/^[A-Z0-9]{4}$/.test(gameCode) || (cartridge && gameCode.slice(0, 3) !== cartridge.gameCode)) {
    if (!cartridge) throw new Error(t('gba-cartridge.unknownCode'));
    const found = /^[\x20-\x7e]{4}$/.test(gameCode) ? t('gba-cartridge.code', gameCode, title ? t('gba-cartridge.codeTitle', title) : '') : t('gba-cartridge.noCode');
    throw new Error(t('gba-cartridge.mismatch', cartridge.title, cartridge.gameCode, found));
  }
  // A translated ROM can retain its source region; this is the header language only.
  return { title, gameCode, language: languages()[gameCode[3]] ?? t('gba-cartridge.region', gameCode[3]) };
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error(t('gba-cartridge.unavailable')));
      return;
    }
    let request;
    try {
      request = globalThis.indexedDB.open(DB_NAME, 1);
    } catch (cause) {
      reject(new Error(t('gba-cartridge.open'), { cause }));
      return;
    }
    let blocked = false;
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);
    };
    request.onblocked = () => {
      blocked = true;
      reject(new Error(t('gba-cartridge.busy')));
    };
    request.onerror = () => reject(new Error(t('gba-cartridge.open'), { cause: request.error }));
    request.onsuccess = () => {
      if (blocked) {
        request.result.close();
        return;
      }
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}

// Each box's dump is stored under its collection id; the transaction, not the request, decides success.
async function withStore(mode, operate, message) {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, mode);
      let result;
      let request;
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = transaction.onerror = () => reject(transaction.error ?? request?.error ?? new Error(t('gba-cartridge.aborted')));
      request = operate(transaction.objectStore(STORE_NAME));
      request.onsuccess = () => { result = request.result; };
    });
  } catch (cause) {
    throw new Error(message, { cause });
  } finally {
    db.close();
  }
}


/** Ids of every box that has an imported dump, without loading the dumps themselves. */
export async function listStoredRoms() {
  return (await withStore('readonly', store => store.getAllKeys(), t('gba-cartridge.read'))).map(String).filter(id=>!id.startsWith('@'));
}

export async function readStoredRom(cartridge) {
  const stored = await withStore('readonly', store => store.get(cartridge.id), t('gba-cartridge.read'));
  if (stored === undefined) return null;
  if (!(stored instanceof ArrayBuffer)) throw new Error(t('gba-cartridge.corrupt'));
  const bytes = new Uint8Array(stored);
  validateGbaRom(bytes, cartridge);
  return bytes;
}

export async function storeRom(cartridge, bytes) {
  validateGbaRom(bytes, cartridge);
  // Copy before opening IDB: neither surrounding bytes nor later caller mutations belong to this import.
  const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  await withStore('readwrite', store => store.put(copy, cartridge.id), t('gba-cartridge.save'));
}

export async function deleteStoredRom(id) {
  await withStore('readwrite', store => store.delete(id), t('gba-cartridge.remove'));
}

// Keep the index separate from the binary. Updating a label must never rewrite the ROM.
const indexKey = id => '@box:' + id;
async function fingerprint(bytes) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return 'local-' + Array.from(hash, byte=>byte.toString(16).padStart(2,'0')).join('');
}

export async function personalBox(file) {
  if (!/\.gba$/i.test(file.name) || file.size > 32 * MIB) throw new Error(t('gba-cartridge.select'));
  const bytes = new Uint8Array(await file.arrayBuffer());
  const {gameCode, title} = validateGbaRom(bytes);
  const id = await fingerprint(bytes);
  const box = { id, platform:'GBA', gameCode:gameCode.slice(0,3), title:file.name.slice(0,-4).trim().slice(0,32)||title||gameCode,
    englishTitle:title || gameCode, genre:t('gba-cartridge.mine'), year:gameCode, color:['#547586','#af5942','#546e50','#855570'][parseInt(id.slice(6,8),16)%4],
    notes:'', description:t('gba-cartridge.private'), personal:true };
  return {box,bytes};
}
export async function storePersonalBox(box,bytes) {
  validateGbaRom(bytes,box);
  return withStore('readwrite',store=>{
    store.add(bytes.slice().buffer,box.id);
    return store.put(box,indexKey(box.id));
  },t('gba-cartridge.duplicate'));
}
export function updatePersonalBox(box) {
  return withStore('readwrite',store=>store.put(box,indexKey(box.id)),t('gba-cartridge.case'));
}
export async function listPersonalBoxes() {
  return withStore('readonly',store=>store.getAll(IDBKeyRange.bound('@box:', '@box:~')),t('gba-cartridge.read'));
}
export function deletePersonalBox(id, hideLocal = false) {
  return withStore('readwrite',store=>{
    if(hideLocal) store.put({id,hidden:true},indexKey(id));
    else store.delete(indexKey(id));
    return store.delete(id);
  },t('gba-cartridge.removeCase'));
}
export function readPoster() {
  return withStore('readonly',store=>store.get('@poster'),t('gba-cartridge.read'));
}
export function storePoster(image) {
  return withStore('readwrite',store=>image ? store.put(image,'@poster') : store.delete('@poster'),t('gba-cartridge.poster'));
}

const localRequest = name => fetch('/__room-local/'+name,{headers:{'X-Room-Local':'1'},cache:'no-store'});
export async function listLocalShelf(){
  if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname))return [];
  const response=await localRequest('index.json');
  if(!response.ok || !response.headers.get('Content-Type')?.startsWith('application/json'))return [];
  return response.json();
}
export async function readLocalRom(box){
  const response=await localRequest(box.id);
  if(!response.ok)throw new Error(t('gba-cartridge.missing'));
  const bytes=new Uint8Array(await response.arrayBuffer());
  validateGbaRom(bytes,box);
  if(await fingerprint(bytes)!==box.id)throw new Error(t('gba-cartridge.changed'));
  return bytes;
}
