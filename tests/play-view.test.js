import { setLocale } from '../src/i18n/index.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fitScreen } from '../src/player/play-view.js';
import { hdSize } from '../src/player/pixel-scaler.js';
import { createGbaScreen } from '../src/room/gba-screen.js';
import { buttonsFor } from '../src/player/gamepad.js';
import { batteryInfo, replaceBattery, validateBattery } from '../src/player/battery.js';
import { transition } from '../src/state.js';

setLocale('zh-CN');

test('desktop uses every available pixel on one axis with no cropping or stretch', () => {
  for (const [w, h] of [
    [1440, 900],
    [2560, 1080],
    [1280, 1024],
    [900, 1600],
  ])
    for (const gba of [true, false]) {
      const box = fitScreen(w, h, gba, false);
      assert.ok(box.left >= 0 && box.top >= 0);
      assert.equal(box.width / box.height, gba ? 1.5 : 4 / 3);
      assert.ok(box.width === w || box.height === h);
    }
});
test('HD follows physical pixels, preserves 3:2, and stays within a 4K-height budget', () => {
  assert.deepEqual(hdSize(900, 1), { width: 1350, height: 900 });
  assert.deepEqual(hdSize(900, 2), { width: 2700, height: 1800 });
  assert.deepEqual(hdSize(1080, 1.25), { width: 2025, height: 1350 });
  assert.deepEqual(hdSize(2160, 2), { width: 3240, height: 2160 });
  assert.deepEqual(hdSize(100, 1), { width: 240, height: 160 });
  for (const [w, h] of [[320, 568], [844, 390], [390, 844]]) {
    const box = fitScreen(w, h, true, true);
    const output = hdSize(box.height, 3);
    assert.equal(output.width / output.height, 1.5);
    assert.ok(Math.abs(output.height - box.height * 3) <= 1);
  }
});
test('TV switches filters on the native frame and restores the regular screen on eject', () => {
  const original = {};
  const screen = { material: original, geometry: { parameters: { width: 1.53, height: 1.115 } } };
  const glass = { visible: true };
  const setFrame = createGbaScreen(screen, glass);
  const source = { width: 240, height: 160 };
  setFrame(source, 'clear', true);
  const { frame, filterMode } = screen.material.uniforms;
  assert.equal(frame.value.image, source);
  assert.equal(glass.visible, false);
  const hd = filterMode.value;
  let disposals = 0;
  frame.value.addEventListener('dispose', () => disposals++);
  for (const filter of ['lines', 'soft', 'pixel']) {
    setFrame(source, filter, true);
    assert.notEqual(filterMode.value, hd);
    assert.equal(glass.visible, filter === 'lines');
    assert.equal(frame.value.image, source);
  }
  setFrame(source, 'clear', false);
  assert.equal(glass.visible, true);
  assert.equal(disposals, 0);
  setFrame(null, 'clear', false);
  assert.equal(screen.material, original);
  assert.equal(frame.value.image, null);
  assert.equal(disposals, 1);
});
test('touch play leaves room for thumbs in both orientations', () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
    [1024, 768],
  ])
    for (const gba of [true, false]) {
      const box = fitScreen(w, h, gba, true);
      assert.ok(box.width >= Math.min(w, 348));
      assert.ok(Math.abs(box.width / box.height - (gba ? 1.5 : 4 / 3)) < 1e-7);
      if (w > h) assert.ok(box.left >= (w <= 780 ? 110 : 156));
      else assert.ok(box.top + box.height <= h - 245);
    }
});
test('pad uses stick dead zone, d-pad, shoulders, menu and swappable action buttons', () => {
  const pad = {
    axes: [-0.49, 0.3],
    buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: [0, 2, 3, 4, 5, 8, 9, 12].includes(i) })),
  };
  assert.deepEqual(
    [...buttonsFor(pad, false)],
    [' ', 'pause', 'view', 'q', 'e', 'Shift', 'Enter', 'ArrowUp'],
  );
  pad.axes = [-0.75, -0.6];
  assert.deepEqual(
    [...buttonsFor(pad, true)],
    ['x', 'pause', 'view', 'q', 'e', 'Shift', 'Enter', 'ArrowUp', 'ArrowLeft'],
  );
});
test('only paused games accept an explicit restart for save replacement', () => {
  for (const phase of ['parked', 'room', 'holding', 'playing', 'ready', 'booting', 'paused']) {
    const state = { id: 'apotris', phase };
    assert.deepEqual(
      transition(state, { type: 'REBOOT' }),
      phase === 'paused' ? { phase: 'booting', id: 'apotris' } : state,
    );
  }
});
const id = 'original';
const path = '/saves/game.sav';
function storage(failAt = 0) {
  const files = new Map([[path, new Uint8Array(512).fill(3)]]);
  const snapshots = [];
  const core = {
    FS: {
      analyzePath: (p) => ({ exists: files.has(p) }),
      readFile: (p) => files.get(p).slice(),
      writeFile: (p, data) => files.set(p, data.slice()),
      unlink: (p) => files.delete(p),
    },
    async FSSync() {
      snapshots.push(new Map(files));
      if (snapshots.length === failAt) throw Error('quota');
    },
  };
  const info = () => batteryInfo(core.FS, path, id);
  const put = (bytes, romId = id) => replaceBattery(core, path, id, { id: romId, bytes });
  return { files, snapshots, info, put };
}
test('invalid size, wrong type of save memory or stale ROM cannot overwrite a battery', async () => {
  for (const size of [512, 8192, 32768, 65536, 131072]) validateBattery(size);
  const { put, snapshots } = storage();
  await assert.rejects(put(new Uint8Array(700)), /大小异常/);
  await assert.rejects(put(new Uint8Array(8192)), /大小不符/);
  await assert.rejects(put(new Uint8Array(512), 'wrong'), /更换/);
  assert.equal(snapshots.length, 0);
});
test('128 KiB flash saves round-trip with or without the mGBA clock data', async () => {
  const { files, info, put } = storage();
  const raw = new Uint8Array(131072).fill(4);
  const extended = new Uint8Array(131088).fill(9);
  files.set(path, raw);
  await put(extended);
  assert.deepEqual(files.get(path), extended);
  assert.deepEqual(info().backup, raw);
  await put(info().backup);
  assert.deepEqual(files.get(path), raw);
  assert.deepEqual(info().backup, extended);
  assert.throws(() => validateBattery(131088, 65536), /大小不符/);
  assert.throws(() => validateBattery(131087, 131072), /大小异常/);
});

test('previous battery is durable before replacement, and restore is reversible', async () => {
  const { put, snapshots, files, info } = storage();
  const next = new Uint8Array(512).fill(8);
  await put(next);
  assert.equal(snapshots[0].get(path)[0], 3);
  assert.equal(snapshots[0].get(path + '.bak')[0], 3);
  assert.deepEqual(files.get(path), next);
  await put(info().backup);
  assert.equal(files.get(path)[0], 3);
  assert.deepEqual(info().backup, next);
});
test('failed sync restores the original virtual and persistent save', async () => {
  for (const stage of [1, 2]) {
    const { put, files, snapshots } = storage(stage);
    await assert.rejects(put(new Uint8Array(512)), /已恢复/);
    assert.equal(files.get(path)[0], 3);
    assert.equal(snapshots.at(-1).get(path)[0], 3);
  }
});
