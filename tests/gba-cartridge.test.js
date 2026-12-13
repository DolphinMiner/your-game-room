import { setLocale } from '../src/i18n/index.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteStoredRom, listStoredRoms, readStoredRom, storeRom, validateGbaRom } from '../src/player/gba-cartridge.js';

const EMERALD = { id:'pokemon-emerald', title:'宝可梦 绿宝石', gameCode:'BPE' };
const RUBY = { id:'pokemon-ruby', title:'宝可梦 红宝石', gameCode:'AXV' };
const validateEmeraldRom = bytes => validateGbaRom(bytes, EMERALD);
const readEmeraldRom = () => readStoredRom(EMERALD);
const storeEmeraldRom = bytes => storeRom(EMERALD, bytes);

const MIB = 1024 * 1024;
// Synthetic data with the public GBA boot logo. Contains no commercial game content.
const LOGO = Buffer.from(
  '24ffae51699aa2213d84820a84e409ad11248b98c0817f21a352be199309ce2010464a4af82731ec58c7e83382e3cebf'
  + '85f4df94ce4b09c194568ac01372a7fc9f844d73a3ca9a615897a327fc039876231dc7610304ae56bf38840040a70efd'
  + 'ff52fe036f9530f197fbc08560d68025a963be03014e38e2f9a234ffbb3e0344780090cb88113a9465c07c6387f03caf'
  + 'd625e48b380aac7221d4f807', 'hex',
);
function fixture({ code = 'BPEE', title = 'POKEMON EMER', size = 16 * MIB } = {}) {
  const bytes = new Uint8Array(size);
  bytes.set([0x2e, 0, 0, 0xea]);
  bytes.set(LOGO, 4);
  bytes.set(Buffer.from(title), 0xa0);
  bytes.set(Buffer.from(code), 0xac);
  bytes.set([0x30, 0x31, 0x96], 0xb0);
  bytes[0xbd] = (-0x19 - bytes.subarray(0xa0, 0xbd).reduce((sum, byte) => sum + byte, 0)) & 0xff;
  return bytes;
}

setLocale('zh-CN');

test('accepts each released language code and a 32 MiB translation with a changed title', () => {
  for (const [suffix, language] of Object.entries({ J:'日语', E:'英语', D:'德语', F:'法语', I:'意大利语', S:'西班牙语', P:'欧洲多语言' })) {
    assert.deepEqual(validateEmeraldRom(fixture({ code:`BPE${suffix}` })), { title:'POKEMON EMER', gameCode:`BPE${suffix}`, language });
  }
  assert.equal(validateEmeraldRom(fixture({ title:'EMERALD CN', size:32 * MIB })).title, 'EMERALD CN');
});

test('rejects ZIP, truncated and oversized inputs, and a different valid GBA game', () => {
  assert.throws(() => validateEmeraldRom(new Uint8Array([0x50, 0x4b, 3, 4])), /ZIP/);
  assert.throws(() => validateEmeraldRom(fixture().subarray(0, MIB / 4 - 1)), /至少/);
  assert.throws(() => validateEmeraldRom(fixture({ size:32 * MIB + 1 })), /过大/);
  assert.throws(() => validateEmeraldRom(fixture({ code:'BPRE' })), /需要游戏代码以 BPE 开头.*BPRE/);
  assert.throws(() => validateEmeraldRom(fixture({ code:'bpee' })), /需要游戏代码/);
  assert.throws(() => validateEmeraldRom(new ArrayBuffer(16 * MIB)), /Uint8Array/);
});

test('each box accepts its own cartridge in any region and small 4 MiB games', () => {
  assert.equal(validateGbaRom(fixture({ code:'AXVJ', title:'POKEMON RUBY', size:16 * MIB }), RUBY).language, '日语');
  assert.equal(validateGbaRom(fixture({ code:'AMAE', title:'SUPER MARIO', size:4 * MIB }), { title:'超级马力欧 Advance', gameCode:'AMA' }).gameCode, 'AMAE');
  assert.throws(() => validateGbaRom(fixture({ code:'BPEE' }), RUBY), /《宝可梦 红宝石》.*AXV.*BPEE（POKEMON EMER）/);
});

test('rejects broken boot markers, logo, reserved fields, and complement independently', () => {
  for (const offset of [3, 0x40, 0xb2, 0xb3, 0xb4, 0xb5, 0xbe, 0xbf]) {
    const bytes = fixture();
    bytes[offset] ^= 1;
    assert.throws(() => validateEmeraldRom(bytes), /文件头无效/, `offset ${offset.toString(16)}`);
  }
  const bytes = fixture();
  bytes[0xbc] = 1;
  assert.throws(() => validateEmeraldRom(bytes), /校验失败/);
});

// A controllable IDB boundary: request success and transaction completion are distinct events.
function storage(t, { automatic = true, stored } = {}) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
  const pending = [];
  const records = new Map(stored === undefined ? [] : [['pokemon-emerald', stored]]);
  let closed = 0;
  const db = {
    objectStoreNames: { contains: () => true },
    close() { closed += 1; },
    transaction(name, mode) {
      assert.equal(name, 'roms');
      const transaction = {
        objectStore() {
          const request = {};
          return {
            get(key) {
              queueMicrotask(() => {
                request.result = records.get(key);
                request.onsuccess?.();
                if (automatic) transaction.complete();
              });
              return request;
            },
            getAllKeys() {
              queueMicrotask(() => {
                request.result = [...records.keys()];
                request.onsuccess?.();
                if (automatic) transaction.complete();
              });
              return request;
            },
            delete(key) {
              transaction.commit = () => records.delete(key);
              queueMicrotask(() => {
                request.onsuccess?.();
                if (automatic) transaction.complete();
              });
              return request;
            },
            put(value, key) {
              transaction.value = value;
              transaction.commit = () => records.set(key, value);
              queueMicrotask(() => {
                request.result = key;
                request.onsuccess?.();
                if (automatic) transaction.complete();
              });
              return request;
            },
          };
        },
        complete() { transaction.commit?.(); transaction.oncomplete?.(); },
        abort() { transaction.error = new Error('Disk full'); transaction.onabort?.(); },
        mode,
      };
      pending.push(transaction);
      return transaction;
    },
  };
  Object.defineProperty(globalThis, 'indexedDB', { configurable:true, value:{
    open() {
      const request = { result:db };
      queueMicrotask(() => request.onsuccess?.());
      return request;
    },
  } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'indexedDB', original);
    else delete globalThis.indexedDB;
  });
  return { pending, records, get closed() { return closed; } };
}

test('stores only the selected byte view and preserves it against later caller mutation', async t => {
  const idb = storage(t);
  const backing = new Uint8Array(16 * MIB + 16).fill(0xee);
  const bytes = backing.subarray(8, backing.length - 8);
  bytes.set(fixture());
  bytes[bytes.length - 1] = 0x73;
  const saving = storeEmeraldRom(bytes);
  bytes[bytes.length - 1] = 0x42;
  await saving;
  assert.equal(idb.records.get('pokemon-emerald').byteLength, 16 * MIB);
  const restored = await readEmeraldRom();
  assert.ok(restored instanceof Uint8Array);
  assert.equal(restored[restored.length - 1], 0x73);
  assert.equal(validateEmeraldRom(restored).gameCode, 'BPEE');
  assert.equal(idb.closed, 2);
});

test('request success alone does not finish saving; transaction completion does', async t => {
  const idb = storage(t, { automatic:false });
  let finished = false;
  const saving = storeEmeraldRom(fixture()).then(() => { finished = true; });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(finished, false);
  assert.equal(idb.records.size, 0);
  idb.pending[0].complete();
  await saving;
  assert.equal(finished, true);
  assert.equal(idb.records.size, 1);
});

test('a transaction abort after request success rejects saving and retains the previous cartridge', async t => {
  const previous = fixture({ code:'BPEJ' }).buffer;
  const idb = storage(t, { automatic:false, stored:previous });
  const saving = storeEmeraldRom(fixture());
  const rejection = assert.rejects(saving, /保存卡带失败/);
  await new Promise(resolve => setImmediate(resolve));
  idb.pending[0].abort();
  await rejection;
  assert.equal(idb.records.get('pokemon-emerald'), previous);
  assert.equal(idb.closed, 1);
});

test('missing saved ROM returns null; malformed saved data fails explicitly', async t => {
  const idb = storage(t);
  assert.equal(await readEmeraldRom(), null);
  idb.records.set('pokemon-emerald', 'not a ROM');
  await assert.rejects(readEmeraldRom(), /已损坏/);
  idb.records.set('pokemon-emerald', new ArrayBuffer(16));
  await assert.rejects(readEmeraldRom(), /不完整/);
});

test('each box keeps its own dump; listing reads only keys and removal leaves the others', async t => {
  const idb = storage(t);
  await storeEmeraldRom(fixture());
  await storeRom(RUBY, fixture({ code:'AXVE', title:'POKEMON RUBY' }));
  assert.deepEqual((await listStoredRoms()).sort(), ['pokemon-emerald', 'pokemon-ruby']);
  assert.equal(validateGbaRom(await readStoredRom(RUBY), RUBY).gameCode, 'AXVE');
  await deleteStoredRom('pokemon-ruby');
  assert.deepEqual(await listStoredRoms(), ['pokemon-emerald']);
  assert.equal(await readStoredRom(RUBY), null);
  // A dump stored under the wrong box is refused when read back.
  idb.records.set('pokemon-ruby', fixture().buffer);
  await assert.rejects(readStoredRom(RUBY), /红宝石/);
});

test('unavailable or denied IndexedDB fails instead of claiming persistence', async t => {
  storage(t);
  Object.defineProperty(globalThis, 'indexedDB', { configurable:true, value:undefined });
  await assert.rejects(storeEmeraldRom(fixture()), /无法使用本地卡带存储/);
  await assert.rejects(readEmeraldRom(), /无法使用本地卡带存储/);
  Object.defineProperty(globalThis, 'indexedDB', { configurable:true, value:{ open() { throw new Error('SecurityError'); } } });
  await assert.rejects(storeEmeraldRom(fixture()), /无法打开本地卡带存储/);
});
