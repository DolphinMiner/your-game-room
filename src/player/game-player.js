import { t } from '../i18n/index.js';
import { createGame } from '../games/games.js';

const bundledGba = {
  apotris: { name:'Apotris', url:'/games/apotris/apotris.gba' },
  blindjump: { name:'BlindJump', url:'/games/blindjump/blindjump.gba' },
};
// A visitor's own dump of a collection box plays as `rom:<box id>`.
const IMPORTED = 'rom:';
export const importedGameId = boxId => IMPORTED + boxId;
export const isGbaGame = id => typeof id === 'string' && (id.startsWith(IMPORTED) || Object.hasOwn(bundledGba,id));
const gbaKeys = { arrowup:'UP', w:'UP', arrowdown:'DOWN', s:'DOWN', arrowleft:'LEFT', a:'LEFT', arrowright:'RIGHT', d:'RIGHT', z:'A', ' ':'A', x:'B', enter:'START', shift:'SELECT', q:'L', e:'R' };

// `readImported(boxId)` fetches an imported dump only when its box is inserted, so many
// imports never sit in memory together.
export function createGamePlayer(canvas, callbacks = {}, loadRuntime = () => import('./gba-runtime.js'), readImported = async () => null) {
  let selected = null, phase = 'idle', runtime = null, soundEnabled = false, gameVolume = .7, generation = 0;
  let runtimeQueue = Promise.resolve(), runtimeOwner = null, fetchController = null;
  const mini = createGame(canvas, { ...callbacks, onState(state) { if (!isGbaGame(selected)) callbacks.onState?.(state); } });
  const getState = () => isGbaGame(selected) ? { id:selected, phase, score:0, best:0 } : mini.getState();
  const notify = () => callbacks.onState?.(getState());
  const report = error => callbacks.onError?.(error);
  function cancelLoad() {
    generation += 1;
    fetchController?.abort();fetchController = null;
    return generation;
  }
  function useRuntime(operation) {
    // Keep an old load's cleanup ahead of the next cartridge's load.
    const result = runtimeQueue.catch(() => {}).then(operation);
    runtimeQueue = result;
    return result;
  }
  async function readBundledRom({name,url}) {
    const controller = new AbortController();fetchController = controller;
    let timedOut = false;
    const expire = () => { timedOut = true; controller.abort(); };
    let timeout = setTimeout(expire, 15000);
    try {
      const response = await fetch(url, { signal:controller.signal });
      if (!response.ok) throw Object.assign(new Error(t('game-player.http', name, response.status)), { status: response.status });
      // A responsive server can still take more than 15 seconds to transfer
      // a 16 MiB cartridge. Bound the body separately from the header wait.
      clearTimeout(timeout);
      timeout = setTimeout(expire, 90000);
      return new Uint8Array(await response.arrayBuffer());
    } catch (cause) {
      if (timedOut) throw new Error(t('game-player.timeout', name), { cause });
      if (cause.status) throw cause;
      throw new Error(t('game-player.load', name), { cause });
    } finally {
      clearTimeout(timeout);
      if (fetchController === controller) fetchController = null;
    }
  }
  async function select(id,replacement) {
    const wasGba = isGbaGame(selected), token = cancelLoad();
    selected = id;
    if (!isGbaGame(id)) {
      mini.select(id);
      if (wasGba && runtime) await useRuntime(() => runtime.stop());
      return token === generation;
    }
    phase = 'loading'; notify();
    try {
      const bytes = id.startsWith(IMPORTED) ? await readImported(id.slice(IMPORTED.length)) : await readBundledRom(bundledGba[id]);
      if (token !== generation) return false;
      if (!bytes) throw new Error(t('game-player.import'));
      if (token !== generation) return false;
      return await useRuntime(async () => {
        if (token !== generation) return false;
        if (!runtime) {
          const { createGbaRuntime } = await loadRuntime();
          if (token !== generation) return false;
          runtime = await createGbaRuntime({
            onError(error) { if(error.fatal && runtimeOwner === generation && isGbaGame(selected)){phase='error';notify();}report(error); },
            onSaveStatus:callbacks.onSaveStatus, soundEnabled, gameVolume,
          });
        }
        if (token !== generation) return false;
        runtime.setSoundEnabled(soundEnabled, gameVolume);runtimeOwner = token;
        try {
          await runtime.loadROM(bytes,replacement);
        } finally {
          if (token !== generation) { await runtime.stop();runtimeOwner = null; }
        }
        if (token !== generation) return false;
        phase = 'title'; notify();return true;
      });
    } catch (error) {
      if (token !== generation) return false;
      phase = 'error';notify();throw error;
    }
  }
  function start() {
    if (!isGbaGame(selected)) { mini.start(); return true; }
    if (!runtime || !['title','paused','playing'].includes(phase)) return false;
    if(runtime.resume()===false)return false;
    phase = 'playing'; notify();return true;
  }
  function pause(value = true) {
    if (!isGbaGame(selected)) { mini.pause(value); return; }
    if (!runtime || !['playing','paused'].includes(phase)) return;
    if (value) { Promise.resolve(runtime.pause()).catch(report); phase = 'paused'; }
    else { if(runtime.resume()===false)return;phase = 'playing'; }
    notify();
  }
  async function stop() {
    cancelLoad();
    selected = null; phase = 'idle'; mini.stop();
    if (runtime) await useRuntime(async () => { await runtime.stop();runtimeOwner = null; });
  }
  function input(key, down) {
    if (!isGbaGame(selected)) { mini.input(key, down); return; }
    const button = gbaKeys[key.toLowerCase()];
    if (button && runtime && (phase === 'playing' || !down)) runtime[down ? 'press' : 'release'](button);
  }
  function render(time, parked = false, clean = false) {
    // Never bake a GBA frame into the 640 × 480 room canvas. The TV and
    // direct view each sample the original 240 × 160 texture exactly once.
    if (isGbaGame(selected) && runtime?.canvas) return runtime.canvas;
    mini.render(time, parked, clean);
    return canvas;
  }
  return {
    select, start, pause, stop, input, render, getState,
    video:() => isGbaGame(selected) && runtime?.canvas ? runtime.canvas : canvas,
    update(dt) { if (!isGbaGame(selected)) mini.update(dt); },
    pointer(x,y) { if (!isGbaGame(selected)) mini.pointer(x,y); },
    setSoundEnabled(value, gain = gameVolume) {
      soundEnabled = value;
      gameVolume = gain;
      runtime?.setSoundEnabled(value, gain);
    },
    battery:() => isGbaGame(selected) && runtime ? runtime.battery() : null,
    flushSave:() => runtime?.flushSave(), exportSave:() => runtime?.exportSave(),
  };
}
