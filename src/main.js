import { t, localizePage, setLocale } from './i18n/index.js';
import * as THREE from 'three';
import { createRoomControls } from './room/navigation.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildRoom } from './room/room.js';
import { GAME_INFO } from './games/games.js';
import { createGamePlayer, importedGameId, isGbaGame } from './player/game-player.js';
import {
  listPersonalBoxes,
  listLocalShelf,
  readLocalRom,
  deletePersonalBox,
  deleteStoredRom,
  listStoredRoms,
  readStoredRom,
  storeRom,
  validateGbaRom,
} from './player/gba-cartridge.js';
import { transition } from './state.js';
import { COLLECTION, COLLECTION_BY_ID, localizeCollection, localizePersonal } from './library/collection.js';
import { createRoomAudio } from './room/room-audio.js';
import { readJournal, writeJournal, tvFraming, stamp, volumeLevel } from './library/journal.js';
import { makeInsertKit } from './room/unbox.js';
import { createPad } from './player/gamepad.js';
import { validateBattery } from './player/battery.js';
import { prepareBox } from './library/case-art.js';
import { createDesk } from './library/desk.js';
import './styles/style.css';
import './styles/after-school.css';
import './styles/play.css';
import './styles/cases.css';
import { createPlayView } from './player/play-view.js';

const $ = (id) => document.getElementById(id);
localizePage();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.createElement('canvas');
canvas.width = 640;
canvas.height = 480;
const screenTexture = new THREE.CanvasTexture(canvas);
screenTexture.colorSpace = THREE.SRGBColorSpace;
screenTexture.minFilter = THREE.LinearFilter;
screenTexture.magFilter = THREE.NearestFilter;
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  $('fatal').hidden = false;
  $('loading').hidden = true;
  throw error;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.tabIndex = 0;
renderer.domElement.setAttribute(
  'aria-label',
  t('main.scene'),
);
$('scene').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#1b201a');
scene.fog = new THREE.FogExp2('#1b201a', 0.019);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.05, 24);
const homePosition = new THREE.Vector3(0.13, 1.65, 3.53);
const homeTarget = new THREE.Vector3(-0.17, 1.31, -1.65);
camera.position.copy(homePosition);
camera.lookAt(homeTarget);
const room = buildRoom(scene, screenTexture);
const kit = makeInsertKit(scene);
const journal = readJournal();
const touch = matchMedia('(pointer: coarse)').matches;
let hovered = null,
  skip = false,
  nextBox = null,
  recordAt = 0,
  noticeTimer;
const inMotion = () => ['inserting', 'booting', 'ejecting', 'returning'].includes(state.phase);
const dialogOpen = () => !!document.querySelector('dialog[open]');
function tip(text, ms = 3500) {
  clearTimeout(noticeTimer);
  $('tip').hidden = !text;
  $('tip').textContent = text;
  if (text) noticeTimer = setTimeout(() => ($('tip').hidden = true), ms);
}
function save() {
  if (!writeJournal(journal)) tip(t('main.temporary'));
  room.medals(Object.values(journal.records).filter((r) => r.won).length);
}
function record(id) {
  return (journal.records[id] ??= {});
}
function recordTime() {
  if (!recordAt || !state.id) return;
  const r = record(state.id);
  r.seconds = (r.seconds || 0) + (performance.now() - recordAt) / 1000;
  recordAt = 0;
  save();
}
function updateMood(key) {
  if (!key || key === 'quality') setQuality(journal.settings.quality);
  room.setMood(journal.settings);
  roomAudio.setWeather(journal.settings.weather);
  renderer.shadowMap.needsUpdate = true;
}
function register(entry) {
  if (COLLECTION_BY_ID[entry.id]) return;
  localizePersonal(entry);
  COLLECTION.push(entry);
  COLLECTION_BY_ID[entry.id] = entry;
  importedBoxes.add(entry.id);
  room.addPersonal(entry, shelfOrder.length);
  shelfOrder.push(entry.id);
  room.arrangePersonal(state.id);
  renderer.shadowMap.needsUpdate = true;
}
const shelfOrder = room.cartridges
  .slice()
  .sort((a, b) => a.shelfIndex - b.shelfIndex)
  .map((cart) => cart.id);
const pmrem = new THREE.PMREMGenerator(renderer);
const reflectionRoom = new RoomEnvironment();
scene.environment = pmrem.fromScene(reflectionRoom, 0.02).texture;
scene.environmentIntensity = 0.2;
reflectionRoom.dispose();
pmrem.dispose();
room.screen.userData.action = 'screen';
room.screen.parent.userData.action = 'screen';
function explore(reason) {
  document.body.classList.add('explored');
  if (reason === 'look' && controllerActive) releaseController();
  if (roomReturn && (reason === 'move' || reason === 'look')) {
    roomReturn = null;
    syncUI();
  }
}
const controls = createRoomControls(camera, renderer.domElement, {
  bounds: room.navigationBounds,
  obstacles: room.obstacles,
  onExplore: explore,
});
let returnPosition = homePosition.clone(),
  returnTarget = homeTarget.clone(),
  returnFov = 62;
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const ambientOcclusion = new SSAOPass(scene, camera, innerWidth, innerHeight, 16);
ambientOcclusion.kernelRadius = 0.24;
ambientOcclusion.minDistance = 0.0003;
ambientOcclusion.maxDistance = 0.018;
composer.addPass(ambientOcclusion);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.11, 0.35, 0.95);
composer.addPass(bloom);
composer.addPass(new OutputPass());
// Retain fine texture and printed labels. Keep full edge antialiasing on geometry.
const antialias = new ShaderPass({
  ...FXAAShader,
  fragmentShader: FXAAShader.fragmentShader.replace('_SubpixelBlending = 1.0', '_SubpixelBlending = 0.44'),
});
composer.addPass(antialias);
function resizeEffects() {
  composer.setSize(innerWidth, innerHeight);
  const ratio = renderer.getPixelRatio();
  antialias.material.uniforms.resolution.value.set(1 / (innerWidth * ratio), 1 / (innerHeight * ratio));
}
function setQuality(quality) {
  const fast = quality === 'low',
    fine = quality === 'high';
  const ratio = fast
    ? Math.min(devicePixelRatio, 1)
    : Math.min(
        Math.max(devicePixelRatio, fine ? 1.4 : 1),
        fine ? 2 : 1.65,
        Math.max(1, Math.sqrt((fine ? 5600000 : 3650000) / (innerWidth * innerHeight))),
      );
  renderer.setPixelRatio(ratio);
  composer.setPixelRatio(ratio);
  ambientOcclusion.enabled = !fast;
  bloom.enabled = !fast;
  renderer.shadowMap.enabled = !fast;
  renderer.shadowMap.needsUpdate = true;
  resizeEffects();
}
resizeEffects();
// The room is static; only moving cartridges need a fresh shadow map.
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
const fill = new THREE.PointLight(0xffe5be, 0, 5, 1.7);
scene.add(fill);
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const gameName = (id) => COLLECTION_BY_ID[id]?.title || t('main.cartridge');
// Every GBA box with a cartridge code can take the visitor's own dump; built-in games need none.
const importedBoxes = new Set();
const localFiles = new Set();
const folderOnly = new Set();
const importable = (id) => Boolean(COLLECTION_BY_ID[id]?.gameCode);
const imported = (id) => importedBoxes.has(id);
const playable = (id) => Boolean(COLLECTION_BY_ID[id]?.playableId) || imported(id);
const gameIdFor = (id) => COLLECTION_BY_ID[id]?.playableId || (importable(id) ? importedGameId(id) : null);
const isGbaCartridge = (id) => isGbaGame(gameIdFor(id));
const cartridgeFor = (id) => ({
  id,
  title: COLLECTION_BY_ID[id].title,
  gameCode: COLLECTION_BY_ID[id].gameCode,
});
let state = { phase: 'room', id: null };
let gameState = { phase: 'idle' };
let zoomed = false;
let controllerActive = false;
let openedObject = null;
let objectDetailsOpen = false;
let inspectionReturn = null;
let roomReturn = null;
let pendingBrowse = null;
let rotation = 0;
let cartAnimation = null;
let cameraAnimation = null;
let bootRemaining = 0;
let bootLoading = false;
let bootAutoStart = false;
let pendingBattery = null;
let lastGbaCartridgeId = 'game',
  pendingExport = false;
let romChecking = true,
  romImporting = null,
  importTarget = null,
  gameNotice = '';
const romNotices = {};
let clockTime = 0;
const roomAudio = createRoomAudio(room.audioAnchors);
let soundEnabled = roomAudio.enabled;
const activeCart = () => room.cartridges.find((c) => c.id === state.id);
const narrowPortrait = () => innerWidth <= 700 && innerWidth <= innerHeight;
const heldScale = (fov = camera.fov) => {
  const height = 2 * 1.45 * Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const size = activeCart()?.size || { width: 0.36, height: 0.46 };
  const fraction = narrowPortrait() ? 0.58 : Math.min(0.58, 1 - 359 / innerWidth);
  return Math.min(
    (height * (narrowPortrait() ? 0.46 : 0.76)) / size.height,
    (height * camera.aspect * Math.max(0.25, fraction)) / size.width,
  );
};
// Original games and the boot screen keep their chiptune beeps; room foley lives in room-audio.js.
function sound(kind) {
  roomAudio.beep(kind);
}
const game = createGamePlayer(
  canvas,
  {
    onState(s) {
      const phaseChanged = gameState.phase !== s.phase;
      gameState = s;
      document.body.dataset.gamePhase = s.phase;
      document.body.dataset.score = String(s.score);
      document.body.dataset.best = String(s.best);
      if (state.id && s.best) record(state.id).best = s.best;
      if (phaseChanged) {
        if (['won', 'over'].includes(s.phase)) {
          if (s.phase === 'won') {
            record(state.id).won = true;
            tip(t('main.medal'));
          }
          recordTime();
          save();
        }
        syncUI();
      }
    },
    onSound: sound,
    onError(error) {
      reportGameError(t('main.gameError', error.message));
    },
    onSaveStatus(result) {
      if (result.status === 'saved' && state.id && isGbaCartridge(state.id)) {
        record(state.id).saved = Date.now();
        save();
      }
      if (result.status === 'error')
        reportGameError(t('main.saveError', result.error.message));
    },
  },
  undefined,
  (id) => (folderOnly.has(id) ? readLocalRom(cartridgeFor(id)) : readStoredRom(cartridgeFor(id))),
);
const playView = createPlayView({
  game,
  journal,
  touch,
  save,
  sync: syncUI,
  tip,
  focus: () => renderer.domElement.focus({ preventScroll: true }),
  blocked: overlayOpen,
  dismiss: dismissOverlays,
  resume: takeController,
});
const pollPad = createPad({
  input: game.input,
  toggle: () => $('tv-action').click(),
  view: () => playView.shortcut('v'),
  disconnect() {
    releaseController();
    tip(t('main.disconnected'));
  },
});
game.stop();
function reportGameError(message) {
  const changed = gameNotice !== message;
  gameNotice = message;
  if (changed && ['ready', 'playing', 'paused'].includes(state.phase)) showObject('console');
}
// Only the list of imported boxes is read at startup; each dump loads when its box is inserted.
const desk = createDesk({
  room,
  journal,
  imported: importedBoxes,
  save,
  choose: chooseBox,
  prepare() {
    releaseController();
    dismissOverlays();
    $('tooltip').hidden = true;
    hovered = null;
  },
  sync: syncUI,
  register,
  showShelf,
  updateMood,
  tip,
});
Promise.all([listStoredRoms(), listPersonalBoxes(), listLocalShelf().catch(() => [])])
  .then(([ids, boxes, local]) => {
    const saved = new Map(boxes.map((b) => [b.id, b]));
    const personal = boxes.filter((box) => !box.hidden && ids.includes(box.id));
    for (const box of local) {
      localFiles.add(box.id);
      if (ids.includes(box.id) || saved.get(box.id)?.hidden) continue;
      folderOnly.add(box.id);
      personal.push(saved.get(box.id) ?? prepareBox(box));
    }
    personal.sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));
    for (const entry of personal) register(entry);
    for (const id of ids) if (importable(id)) importedBoxes.add(id);
  })
  .catch((error) => {
    for (const entry of COLLECTION) if (entry.gameCode) romNotices[entry.id] = error.message;
    tip(error.message);
  })
  .finally(() => {
    romChecking = false;
    renderCollectionShortcuts();
    if (
      state.phase === 'room' &&
      !overlayOpen() &&
      playable(journal.inserted) &&
      send('RESTORE', journal.inserted, { imported: imported(journal.inserted) })
    ) {
      const cart = activeCart();
      cart.group.visible = true;
      room.focusCartridge(state.id);
      kit.open(cart, COLLECTION_BY_ID[state.id]);
      kit.detach();
      kit.close();
      kit.chip.position.copy(room.slotPosition);
      kit.chip.quaternion.identity();
      kit.chip.scale.setScalar(1);
      renderer.shadowMap.needsUpdate = true;
    }
    syncUI();
  });
$('rom-file').addEventListener('change', async (event) => {
  const file = event.target.files[0],
    id = importTarget;
  event.target.value = '';
  importTarget = null;
  if (!file || !id) return;
  romImporting = id;
  romNotices[id] = t('main.reading');
  syncUI();
  try {
    if (file.size > 32 * 1024 * 1024) throw new Error(t('main.size'));
    const bytes = new Uint8Array(await file.arrayBuffer()),
      header = validateGbaRom(bytes, cartridgeFor(id));
    await storeRom(cartridgeFor(id), bytes);
    importedBoxes.add(id);
    romNotices[id] = t('main.loaded', header.gameCode, header.language);
  } catch (error) {
    romNotices[id] = error.message;
  } finally {
    romImporting = null;
    renderCollectionShortcuts();
    syncUI();
  }
});

function chooseRomFile(id) {
  if (!romChecking && !romImporting) {
    importTarget = id;
    $('rom-file').click();
  }
}
async function removeRom(id) {
  const entry = COLLECTION_BY_ID[id];
  try {
    if (entry.personal) {
      await deletePersonalBox(id, localFiles.has(id));
      folderOnly.delete(id);
      putBack(() => {
        room.removePersonal(id);
        COLLECTION.splice(COLLECTION.indexOf(entry), 1);
        delete COLLECTION_BY_ID[id];
        shelfOrder.splice(shelfOrder.indexOf(id), 1);
        room.arrangePersonal(state.id);
        renderCollectionShortcuts();
        renderer.shadowMap.needsUpdate = true;
        syncUI();
        tip(t('main.removed'));
      });
    } else await deleteStoredRom(id);
    importedBoxes.delete(id);
    if (entry.personal) delete romNotices[id];
    else romNotices[id] = t('main.deleted');
  } catch (error) {
    tip(error.message);
  }
  renderCollectionShortcuts();
  syncUI();
}

function send(type, id, extra) {
  const next = transition(state, { type, id, ...extra });
  if (next === state) return false;
  state = next;
  document.body.dataset.phase = state.phase;
  delete document.body.dataset.sequence;
  document.body.dataset.game = state.id || '';
  syncUI();
  return true;
}
function syncUI() {
  const held = state.phase === 'holding';
  const busy = ['inserting', 'booting', 'ejecting', 'returning'].includes(state.phase);
  if (held && !dialogOpen() && !openedObject && $('room-menu').hidden && $('help').hidden) {
    openedObject = { kind: 'cartridge', id: state.id };
    objectDetailsOpen = false;
    $('object-card').hidden = false;
  }
  if (['over', 'won'].includes(gameState.phase)) controllerActive = false;
  $('app').className = state.phase + (busy ? ' busy' : '');
  $('touch-controls').hidden = !(controllerActive && touch);
  $('gba-touch').hidden = !isGbaCartridge(state.id);
  $('room-status').textContent = controllerActive ? t('main.controllerOn') : t('main.inRoom');
  roomAudio.setGameActive(controllerActive && state.phase === 'playing');
  $('controls-hint').textContent = held
    ? t('main.holdHint')
    : controllerActive
      ? t('main.controllerHint')
      : t('main.walkHint');
  const messages = {
    parked: t('main.parked'),
    inserting: t('main.inserting'),
    booting: t('main.booting'),
    ready: t('main.ready'),
    ejecting: t('main.ejecting'),
    returning: t('main.returning'),
    paused: t('main.paused'),
  };
  $('live-status').textContent = messages[state.phase] || '';
  controls.enabled = !held && !busy && !cameraAnimation && !overlayOpen();
  controls.lookEnabled = !zoomed;
  controls.walkEnabled = !zoomed && !controllerActive;
  $('tv-focus-hint').hidden = !zoomed || busy || overlayOpen();
  $('tv-swap').hidden = !state.id;
  $('tv-action').textContent = !state.id
    ? t('main.choose')
    : controllerActive
      ? t('main.pause')
      : gameState.phase === 'over' || gameState.phase === 'won'
        ? t('main.replay')
        : state.phase === 'paused'
          ? t('main.resume')
          : t('main.play');
  $('last-played').hidden = zoomed || overlayOpen() || !['parked', 'paused', 'ready'].includes(state.phase);
  $('last-played').textContent =
    (state.phase === 'parked' ? t('main.powerLabel') : state.phase === 'paused' ? t('main.resumeLabel') : t('main.startLabel')) +
    gameName(state.id);
  $('entry-hint').hidden =
    !!roomReturn || journal.visited || zoomed || overlayOpen() || state.phase !== 'room';
  $('catalog-toggle').hidden = busy || zoomed || held || overlayOpen();
  $('menu-toggle').hidden = busy || held;
  $('window-seat').hidden = zoomed || roomReturn?.place === 'desk';
  $('filter-choice').hidden = !zoomed || !isGbaCartridge(state.id);
  $('display-filter').value = journal.settings.filter;
  $('console-open').hidden = !isGbaCartridge(state.id) || state.phase === 'parked';
  $('skip').hidden = skip || state.phase !== 'inserting';
  document.body.classList.toggle('watching', zoomed);
  document.body.classList.toggle('controlling', controllerActive);
  playView.update({
    watching: zoomed && !busy,
    hasGame: !!state.id,
    isGba: isGbaCartridge(state.id),
    name: gameName(state.id),
    paused: state.phase === 'paused',
  });
  const canBrowse = !busy && !held && !zoomed && !overlayOpen();
  $('shelf-bar').hidden = !canBrowse || roomReturn?.place !== 'shelf';
  $('seat-exit').hidden = !canBrowse || roomReturn?.place !== 'desk';
  $('shelf-open').hidden = !canBrowse || !!roomReturn;
  if (!busy && !held) {
    const { page, pages, count } = room.arrangePersonal(state.id);
    $('shelf-open').hidden ||= !count;
    $('shelf-open').textContent = t('main.shelfLabel') + count;
    $('shelf-prev').hidden = $('shelf-next').hidden = pages === 1;
    $('shelf-prev').disabled = page === 0;
    $('shelf-next').disabled = page === pages - 1;
    $('shelf-status').textContent = pages > 1 ? page + 1 + ' / ' + pages : t('main.shelfCount', count);
  }
  $('controls-hint').textContent = zoomed
    ? t('main.tvHint')
    : $('controls-hint').textContent;
  document.querySelectorAll('[data-object]').forEach((button) => {
    button.disabled = held || busy;
  });
  if (openedObject) renderObjectCard();
}
function ease(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
function moveCart(cart, position, quaternion, scale, duration, complete, arc = 0) {
  cartAnimation = {
    cart,
    from: cart.group.position.clone(),
    to: position.clone(),
    qFrom: cart.group.quaternion.clone(),
    qTo: quaternion.clone(),
    sFrom: cart.group.scale.x,
    sTo: scale,
    duration: reducedMotion || skip ? 0.025 : duration,
    elapsed: 0,
    complete,
    arc,
  };
}
function moveCamera(position, target, duration = 0.65, fov = camera.fov) {
  cameraAnimation = {
    from: camera.position.clone(),
    to: position.clone(),
    targetFrom: controls.target.clone(),
    targetTo: target.clone(),
    fovFrom: camera.fov,
    fovTo: fov,
    duration: reducedMotion || skip ? 0.025 : duration,
    elapsed: 0,
  };
  controls.enabled = false;
}
function heldPosition(position = camera.position, quaternion = camera.quaternion) {
  const offset = THREE.MathUtils.clamp((innerWidth - 1250) / 2200, -0.32, 0);
  return new THREE.Vector3(narrowPortrait() ? 0 : offset, narrowPortrait() ? 0.34 : 0, -1.45)
    .applyQuaternion(quaternion)
    .add(position);
}
function heldQuaternion() {
  return camera.quaternion
    .clone()
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotation));
}
function shelfCamera(duration = 0.7) {
  const { position, target } = room.personalView;
  const width = 2.68;
  const fov = THREE.MathUtils.radToDeg(2 * Math.atan(width / (2 * 1.93 * camera.aspect)));
  moveCamera(position, target, duration, THREE.MathUtils.clamp(fov, 46, 77));
  if (fov > 77) {
    // On a tall screen the camera backs past the coffee table. Lift the lens
    // enough to see cartridges on the lower shelf over the console.
    const distance = width / (2 * camera.aspect * Math.tan(THREE.MathUtils.degToRad(38.5)));
    cameraAnimation.to.x = target.x - distance;
    cameraAnimation.to.y = Math.max(position.y, 0.21 + distance * 0.51);
  }
}
function rememberRoom(place) {
  roomReturn ??= { position: camera.position.clone(), target: controls.target.clone(), fov: camera.fov };
  roomReturn.place = place;
}
function showShelf(id) {
  if (inMotion() || state.phase === 'holding' || zoomed) return false;
  rememberRoom('shelf');
  dismissOverlays();
  room.arrangePersonal(state.id, id);
  renderer.shadowMap.needsUpdate = true;
  explore();
  shelfCamera();
  syncUI();
  if (id) tip(t('main.placed', gameName(id)));
  return true;
}
function returnToRoom() {
  if (!roomReturn) return;
  const { position, target, fov } = roomReturn;
  roomReturn = null;
  moveCamera(position, target, 0.65, fov);
  tip('');
  syncUI();
}
function pageShelf(step) {
  room.turnShelf(step, state.id);
  renderer.shadowMap.needsUpdate = true;
  syncUI();
}
$('shelf-open').onclick = () => showShelf();
$('seat-exit').onclick = $('shelf-exit').onclick = returnToRoom;
$('shelf-prev').onclick = () => pageShelf(-1);
$('shelf-next').onclick = () => pageShelf(1);
$('shelf-add').onclick = () => {
  desk.library('mine');
  $('local-file').click();
};
function pick(id, keepView = false) {
  if (zoomed || !send('PICK', id)) return;
  if (!keepView)
    inspectionReturn = {
      position: camera.position.clone(),
      target: controls.target.clone(),
      fov: camera.fov,
    };
  explore();
  dismissOverlays();
  renderer.domElement.focus({ preventScroll: true });
  const cart = activeCart();
  if (COLLECTION_BY_ID[id].personal) room.arrangePersonal(state.id, id);
  cart.group.visible = true;
  hovered = null;
  rotation = -0.08;
  room.focusCartridge(id);
  const view = keepView
      ? { position: camera.position.clone(), target: controls.target.clone() }
      : COLLECTION_BY_ID[id].personal
        ? room.personalView
        : room.shelfView,
    pose = new THREE.Object3D();
  pose.position.copy(view.position);
  pose.lookAt(view.target);
  // Object3D looks along +Z; the camera and the cartridge face along -Z.
  pose.rotateY(Math.PI);
  if (!keepView) moveCamera(view.position, view.target, 0.7, 54);
  const quaternion = pose.quaternion
    .clone()
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotation));
  moveCart(cart, heldPosition(view.position, pose.quaternion), quaternion, heldScale(54), 0.7, null, 0.08);
  openedObject = { kind: 'cartridge', id };
  objectDetailsOpen = false;
  $('object-card').hidden = false;
  fill.intensity = 1.8;
  roomAudio.cue('pickup');
  $('tooltip').hidden = true;
  syncUI();
}
function browseCollection(direction, id = null) {
  if (state.phase !== 'holding' || cartAnimation || cameraAnimation) return;
  const current = shelfOrder.indexOf(state.id);
  const next = shelfOrder[(current + direction + shelfOrder.length) % shelfOrder.length];
  const cart = activeCart();
  if (!send('RETURN')) return;
  pendingBrowse = id || next;
  closeObject();
  moveCart(
    cart,
    cart.homePosition,
    cart.homeQuaternion,
    1,
    0.3,
    () => {
      const nextId = pendingBrowse;
      pendingBrowse = null;
      send('HOME');
      room.arrangePersonal(null);
      if (nextId) pick(nextId, true);
      else fill.intensity = 0;
    },
    0.04,
  );
}
function restoreInspectionView() {
  if (!inspectionReturn) return;
  const { position, target, fov } = inspectionReturn;
  inspectionReturn = null;
  moveCamera(position, target, 0.8, fov);
}
function putBack(after) {
  if (!send('RETURN')) return;
  closeObject();
  restoreInspectionView();
  const cart = activeCart();
  moveCart(cart, cart.homePosition, cart.homeQuaternion, 1, 0.8, () => {
    send('HOME');
    fill.intensity = 0;
    room.arrangePersonal(null);
    if (typeof after === 'function') after();
  });
  roomAudio.cue('putback');
}
function chooseBox(id) {
  if (inMotion() || romImporting) return;
  dismissOverlays();
  if (state.phase === 'holding') {
    if (id !== state.id) browseCollection(1, id);
    return;
  }
  if (state.phase === 'room') {
    if (zoomed) {
      zoomed = false;
      cameraAnimation = null;
      camera.position.copy(returnPosition);
      controls.target.copy(returnTarget);
      camera.lookAt(returnTarget);
      controls.zoomTo(returnFov, true);
      controls.sync();
    }
    pick(id);
    return;
  }
  if (id === state.id) {
    focusTV();
    return;
  }
  showObject('cartridge', id);
}
function requestEject(target = null) {
  const current = state.id;
  if (!current || inMotion()) return;
  const next = target && playable(target);
  const label = target ? (next ? t('main.switch') : t('main.browse')) : t('main.eject');
  const run = () => {
    nextBox = target;
    eject();
  };
  if (state.phase === 'parked' || ['over', 'won'].includes(gameState.phase)) {
    run();
    return;
  }
  const notice = isGbaCartridge(current)
    ? COLLECTION_BY_ID[current].saveHint || t('main.saveFirst')
    : t('main.endRound');
  desk.confirm(
    label,
    t('main.ejectName', gameName(current)) + notice + (next ? t('main.thenPlay', gameName(target)) : ''),
    label,
    run,
  );
}

function insert() {
  if (state.phase !== 'holding' || cartAnimation || romImporting) return;
  if (importable(state.id) && !imported(state.id)) {
    chooseRomFile(state.id);
    return;
  }
  if (!send('INSERT', undefined, { imported: imported(state.id) })) return;
  const cart = activeCart(),
    entry = COLLECTION_BY_ID[state.id];
  bootAutoStart = true;
  gameNotice = '';
  closeObject();
  tip('');
  const back = inspectionReturn;
  inspectionReturn = null;
  returnPosition.copy(back.position);
  returnTarget.copy(back.target);
  returnFov = back.fov;
  const openSize = Math.min(1.68, camera.aspect * 1.34);
  const openPos = new THREE.Vector3(0.19 * openSize, 0.015, -1.55)
    .applyQuaternion(camera.quaternion)
    .add(camera.position);
  moveCart(cart, openPos, camera.quaternion, openSize, 0.26, () => {
    document.body.dataset.sequence = 'open';
    kit.open(cart, { ...entry, controls: entry.controls || GAME_INFO[entry.id]?.controls });
    kit.setAngle(-2.98);
    roomAudio.cue('flip');
    moveCart(cart, openPos, camera.quaternion, openSize, 0.62, () => {
      document.body.dataset.sequence = 'lift';
      kit.detach();
      roomAudio.cue('unclip');
      const chip = { group: kit.chip };
      const lifted = kit.chip.position
        .clone()
        .add(new THREE.Vector3(-0.12, 0.11, 0.32).applyQuaternion(camera.quaternion));
      moveCart(chip, lifted, camera.quaternion, openSize * 1.13, 0.38, () => {
        document.body.dataset.sequence = 'move';
        kit.setAngle(0);
        fill.intensity = 0;
        const pos = new THREE.Vector3(0.8, 1.65, 2.09),
          target = new THREE.Vector3(0.97, 0.98, 0.57);
        moveCamera(pos, target, 0.72, Math.min(74, Math.max(40, 44 / camera.aspect)));
        // Move the case and the loose cartridge separately during the trip to the table.
        const start = cart.group.position.clone(),
          turn = cart.group.quaternion.clone();
        const above = room.slotPosition.clone().add(new THREE.Vector3(0, 0.29, 0));
        moveCart(
          chip,
          above,
          room.slotQuaternion,
          1,
          0.86,
          () => {
            kit.close();
            document.body.dataset.sequence = 'slot';
            const press = room.slotPosition.clone();
            press.y -= 0.016;
            moveCart(chip, press, room.slotQuaternion, 1, 0.29, () => {
              roomAudio.cue('insert');
              moveCart(chip, room.slotPosition, room.slotQuaternion, 1, 0.105, powerOn);
            });
          },
          0.22,
        );
        cartAnimation.follow = (t) => {
          cart.group.position.lerpVectors(start, kit.deskPosition, t);
          cart.group.quaternion.slerpQuaternions(turn, kit.deskRotation, t);
          cart.group.scale.setScalar(THREE.MathUtils.lerp(openSize, 0.72, t));
        };
      });
    });
  });
}
function tvPose() {
  const { distance, fov, shift } = tvFraming(innerWidth, innerHeight, touch);
  const target = room.screenCenter.clone();
  target.y -= shift;
  return { position: target.clone().add(new THREE.Vector3(0, 0, distance)), target, fov };
}
function centerTV(duration = 0.6) {
  const pose = tvPose();
  zoomed = true;
  moveCamera(pose.position, pose.target, duration, pose.fov);
}
function rememberView() {
  if (zoomed) return;
  returnPosition.copy(camera.position);
  returnTarget.copy(controls.target);
  returnFov = camera.fov;
}
function powerOn() {
  if (state.phase === 'parked') {
    rememberView();
    bootAutoStart = true;
    dismissOverlays();
    gameNotice = '';
    send('POWER');
  } else if (state.phase === 'inserting') send('INSERTED');
  roomAudio.cue('crtOn');
  roomAudio.setTvOn(true);
  const m = room.powerLed.material;
  m.color.set('#ff6342');
  m.emissive.set('#ff4215');
  m.emissiveIntensity = 2;
  bootRemaining = skip || reducedMotion ? 0.04 : 1.0;
  bootLoading = false;
  centerTV(0.85);
  syncUI();
}
async function eject() {
  if (!['parked', 'ready', 'playing', 'paused'].includes(state.phase)) return;
  if (!nextBox) playView.leaveFullscreen();
  releaseController();
  dismissOverlays();
  tip('');
  if (zoomed) {
    zoomed = false;
    moveCamera(returnPosition, returnTarget, 0.56, returnFov);
  }
  if (!send('EJECT')) return;
  gameNotice = '';
  try {
    await game.stop();
  } catch (error) {
    pendingExport = true;
    gameNotice = t('main.failed') + error.message + t('main.exportHint');
    nextBox = null;
  }
  gameState = game.getState();
  roomAudio.cue('eject');
  returnInsertedCartridge();
}
function returnInsertedCartridge() {
  const cart = activeCart();
  roomAudio.setTvOn(false);
  journal.inserted = null;
  save();
  const power = room.powerLed.material;
  power.color.set('#481c14');
  power.emissive.set('#000000');
  power.emissiveIntensity = 0.15;
  if (zoomed) {
    zoomed = false;
    moveCamera(returnPosition, returnTarget, 0.6, returnFov);
  }
  moveCart(
    { group: kit.chip },
    room.slotPosition.clone().add(new THREE.Vector3(0, 0.31, 0)),
    room.slotQuaternion,
    1,
    0.25,
    () => {
      moveCart({ group: kit.chip }, kit.deskPosition, kit.deskRotation, 0.72, 0.27, () => {
        kit.putAway();
        moveCart(
          cart,
          cart.homePosition,
          cart.homeQuaternion,
          1,
          0.62,
          () => {
            send('HOME');
            room.arrangePersonal(null);
            const next = nextBox;
            nextBox = null;
            if (gameNotice) showObject('console');
            else if (next) {
              pick(next);
              if (playable(next)) cartAnimation.complete = insert;
            }
          },
          0.35,
        );
      });
    },
  );
}
async function finishBoot() {
  bootLoading = true;
  try {
    const replacement = pendingBattery;
    pendingBattery = null;
    if ((await game.select(gameIdFor(state.id), replacement)) === false) return;
    if (isGbaCartridge(state.id)) {
      lastGbaCartridgeId = state.id;
      pendingExport = false;
    }
    journal.inserted = state.id;
    journal.visited = true;
    save();
    gameState = game.getState();
    send('BOOTED');
    sound('boot');
    if (bootAutoStart && !document.hidden && !overlayOpen()) takeController();
    if (replacement) tip(t('main.rebooted'));
  } catch (error) {
    gameNotice = error.message.includes('dynamically imported module')
      ? t('main.initError')
      : t('main.startError') + error.message;
    try {
      await game.stop();
    } catch (saveError) {
      pendingExport = true;
      gameNotice += ' · ' + saveError.message;
    }
    if (send('BOOT_FAILED')) returnInsertedCartridge();
  } finally {
    bootLoading = false;
    skip = false;
  }
}
function focusTV() {
  if (cartAnimation || state.phase === 'holding' || inMotion()) return;
  if (state.phase === 'parked') {
    powerOn();
    return;
  }
  if (zoomed && !state.id) {
    desk.library('play');
    return;
  }
  dismissOverlays();
  explore();
  rememberView();
  if (!zoomed) centerTV();
  if (state.id) takeController();
  syncUI();
}
function exitTVView() {
  if (!zoomed || inMotion()) return;
  playView.leaveFullscreen();
  tip('');
  releaseController();
  zoomed = false;
  dismissOverlays();
  moveCamera(returnPosition, returnTarget, 0.55, returnFov);
  syncUI();
  renderer.domElement.focus({ preventScroll: true });
}
function releaseController() {
  if (['inserting', 'booting'].includes(state.phase)) bootAutoStart = false;
  recordTime();
  controllerActive = false;
  for (const key of gameplayKeys) game.input(key, false);
  if (state.phase === 'playing' && gameState.phase === 'playing') {
    game.pause(true);
    send('PAUSE');
  }
  syncUI();
}
function takeController() {
  if (gameState.phase === 'error') {
    showObject('console');
    return;
  }
  if (state.phase === 'parked') {
    powerOn();
    return;
  }
  if (!['ready', 'paused', 'playing'].includes(state.phase)) {
    if (!inMotion()) desk.library('play');
    return;
  }
  if (!zoomed) {
    rememberView();
    centerTV();
  }
  dismissOverlays();
  controllerActive = true;
  if (gameState.phase === 'paused') game.pause(false);
  else if (gameState.phase !== 'playing' && game.start() === false) {
    controllerActive = false;
    syncUI();
    return;
  }
  gameState = game.getState();
  send('START');
  syncUI();
  record(state.id).last = Date.now();
  recordAt = performance.now();
  save();
  const entry = COLLECTION_BY_ID[state.id];
  tip(
    touch
      ? isGbaCartridge(state.id)
        ? t('main.padHint')
        : GAME_INFO[state.id].controls.replace(t('main.space'), 'A')
      : isGbaCartridge(state.id)
        ? t('main.gbaHint')
        : GAME_INFO[state.id].controls,
    4400,
  );
  renderer.domElement.focus({ preventScroll: true });
}
function flipCartridge() {
  if (state.phase !== 'holding' || cartAnimation) return;
  rotation += Math.PI;
  roomAudio.cue('flip');
  moveCart(activeCart(), heldPosition(), heldQuaternion(), heldScale(), 0.5);
  syncUI();
}
function resetView() {
  roomReturn = null;
  playView.leaveFullscreen();
  releaseController();
  if (state.phase === 'holding') putBack();
  zoomed = false;
  dismissOverlays();
  moveCamera(homePosition, homeTarget, 0.65, 62);
  syncUI();
}
function inspectingCard() {
  return state.phase === 'holding' && openedObject?.kind === 'cartridge' && openedObject.id === state.id;
}
function overlayOpen() {
  return (
    dialogOpen() ||
    !$('room-menu').hidden ||
    !$('help').hidden ||
    (!$('object-card').hidden && !inspectingCard())
  );
}
function closeObject(restoreFocus = false) {
  openedObject = null;
  $('object-card').hidden = true;
  if (restoreFocus) renderer.domElement.focus({ preventScroll: true });
  syncUI();
}
function dismissOverlays() {
  openedObject = null;
  $('object-card').hidden = true;
  $('room-menu').hidden = true;
  $('help').hidden = true;
  $('menu-toggle').setAttribute('aria-expanded', 'false');
  $('help-toggle').setAttribute('aria-expanded', 'false');
  syncUI();
}
function showObject(kind, id) {
  if (['inserting', 'booting', 'ejecting', 'returning'].includes(state.phase)) return;
  releaseController();
  dismissOverlays();
  explore();
  openedObject = { kind, id };
  objectDetailsOpen = kind !== 'cartridge';
  $('object-card').hidden = false;
  syncUI();
  $('object-close').focus({ preventScroll: true });
}
function renderObjectCard() {
  const { kind, id } = openedObject;
  const actions = $('object-actions');
  actions.replaceChildren();
  // Only actions that lead to play get the red stamp; everything else is an ink outline.
  const action = (label, run, { keepOpen = false, primary = false } = {}) => {
    const button = document.createElement('button');
    button.textContent = label;
    if (primary) button.className = 'primary';
    button.disabled = Boolean(cartAnimation || romImporting || (importable(id) && romChecking));
    button.onclick = () => {
      if (!keepOpen) closeObject();
      run();
    };
    actions.append(button);
  };
  let title = '',
    description = '',
    detail = '';
  if (kind === 'cartridge') {
    const info = COLLECTION_BY_ID[id];
    title = info.title;
    description = info.description;
    detail = `${info.title.toLowerCase() === info.englishTitle.toLowerCase() ? '' : info.englishTitle + '\n'}${info.notes || ''}${playable(id) ? '\n' + (info.controls || (isGbaCartridge(id) ? t('game-player.controls') : GAME_INFO[info.playableId].controls)) : ''}`;
    if (importable(id) && !info.personal)
      detail += t('main.ownFile', info.gameCode, romNotices[id] ? '\n' + romNotices[id] : '');
    if (state.phase === 'room') action(t('main.take'), () => pick(id));
    else if (state.phase === 'holding' && state.id === id) {
      if (importable(id) && !imported(id)) {
        const mine = COLLECTION.find((e) => e.personal && e.catalogId === id);
        if (mine) action(t('main.takeMine'), () => browseCollection(1, mine.id), { primary: true });
        action(
          romChecking ? t('main.booting') : romImporting === id ? t('main.loading') : t('main.loadFile'),
          () => chooseRomFile(id),
          { keepOpen: true, primary: !mine },
        );
        action(t('main.return'), putBack);
      } else if (playable(id)) {
        action(t('main.insert'), insert, { primary: true });
        if (imported(id) && objectDetailsOpen)
          action(
            folderOnly.has(id) ? t('main.hide') : t('main.remove'),
            () =>
              desk.confirm(
                t('main.removeName', info.title),
                folderOnly.has(id)
                  ? t('main.hideDetail')
                  : t(info.personal ? 'main.removeCase' : 'main.removeDetail'),
                t('main.confirmRemove'),
                () => removeRom(id),
              ),
            { keepOpen: true },
          );
      } else action(t('main.return'), putBack);
    } else if (state.id === id) action(t('main.grab'), takeController, { primary: true });
    else
      action(playable(id) ? t('main.switch') : t('main.browse'), () => requestEject(id), { primary: playable(id) });
    const rec = journal.records[id];
    if (rec?.note && !info.personal) detail += t('main.note') + rec.note;
    if (rec?.last) detail += t('main.last') + stamp(rec.last);
    if (rec?.saved) detail += t('main.synced') + stamp(rec.saved);
  } else if (kind === 'console') {
    title = t('main.console');
    description = t('main.consoleIntro');
    detail = state.id ? t('main.current', gameName(state.id)) : t('main.insertHint');
    if (state.phase === 'room') action(t('main.choose'), () => desk.library('play'), { primary: true });
    if (state.phase === 'parked') {
      action(t('main.power'), powerOn, { primary: true });
      action(t('main.eject'), () => requestEject());
    }
    if (state.phase === 'holding' && playable(state.id)) action(t('main.insertHeld'), insert, { primary: true });
    if (['ready', 'playing', 'paused'].includes(state.phase)) {
      if (gameState.phase !== 'error') action(t('main.grab'), takeController, { primary: true });
      action(gameState.phase === 'error' ? t('main.retry') : t('main.eject'), () => requestEject());
    }
    if ((isGbaCartridge(state.id) && state.phase !== 'parked') || pendingExport) {
      detail += `\n${COLLECTION_BY_ID[state.id]?.controls || t('game-player.controls')}\n${COLLECTION_BY_ID[state.id]?.saveHint || t('main.inGameSave')}${gameNotice ? '\n' + gameNotice : ''}`;
      action(t('main.exportSave'), exportGbaSave, { keepOpen: true });
      if (state.phase === 'paused' && gameState.phase === 'paused' && game.battery()) {
        action(t('main.importSave'), () => $('battery-file').click(), { keepOpen: true });
        if (game.battery().backup?.length) action(t('main.restoreSave'), () => requestBattery(), { keepOpen: true });
      }
    } else if (gameNotice) detail += '\n' + gameNotice;
  } else {
    const notes = {
      'poster-orbit': [t('main.poster'), 'OUT OF THIS WORLD.', t('main.posterDetail')],
      magazine: [
        t('main.magazine'),
        t('main.magazineIntro'),
        t('main.magazineDetail'),
      ],
      mug: [t('main.mug'), t('main.mugIntro'), t('main.mugDetail')],
      lace: [t('main.lace'), t('main.laceIntro'), t('main.laceDetail')],
      calendar: [
        t('main.calendar'),
        t('main.calendarIntro'),
        t('main.calendarDetail'),
      ],
      thermos: [t('main.thermos'), t('main.thermosIntro'), t('main.thermosDetail')],
      piggy: [t('main.piggy'), t('main.piggyIntro'), t('main.piggyDetail')],
      award: [t('main.award'), t('main.awardIntro'), t('main.awardDetail')],
      photo: [t('main.photo'), t('main.photoIntro'), t('main.photoDetail')],
      remote: [t('main.remote'), t('main.remoteIntro'), t('main.remoteDetail')],
      homework: [t('main.homework'), t('main.homeworkIntro'), t('main.homeworkDetail')],
      multicart: [t('main.multicart'), 'SUPER 128 IN 1', t('main.tape')],
      guides: [t('main.guides'), t('main.guidesIntro'), t('main.guidesDetail')],
      'cookie-tin': [
        t('main.tin'),
        t('main.tinIntro'),
        t('main.tinDetail'),
      ],
      'console-box': [t('main.box'), t('main.boxIntro'), t('main.boxDetail')],
      magazines: [t('main.oldIssues'), t('main.oldIntro'), t('main.oldDetail')],
      shoebox: [
        t('main.shoebox'),
        t('main.shoeIntro'),
        t('main.shoeDetail'),
      ],
      handheld: [t('main.handheld'), t('main.handheldIntro'), t('main.handheldDetail')],
    };
    [title, description, detail] = notes[id] || [t('main.object'), '', ''];
  }
  $('object-title').textContent = title;
  $('object-description').textContent = description;
  $('object-detail').textContent = detail;
  $('object-meta').textContent =
    kind === 'cartridge'
      ? `${COLLECTION_BY_ID[id].platform === 'ORIGINAL' ? t('main.original') : COLLECTION_BY_ID[id].platform} · ${COLLECTION_BY_ID[id].year} · ${COLLECTION_BY_ID[id].genre}`
      : '';
  $('object-availability').textContent =
    kind !== 'cartridge'
      ? ''
      : importable(id)
        ? romNotices[id] ||
          (folderOnly.has(id)
            ? t('main.project')
            : imported(id)
              ? t('main.imported')
              : t('main.loadHint'))
        : playable(id)
          ? isGbaCartridge(id)
            ? t('main.builtIn')
            : t('main.playable')
          : COLLECTION_BY_ID[id].platform === 'NDS'
            ? t('main.ds')
            : t('main.displayOnly');
  if (kind === 'cartridge' && state.id !== id && state.id)
    $('object-availability').textContent = t('main.inserted') + gameName(state.id);
  $('favorite').hidden = $('edit-box').hidden = kind !== 'cartridge';
  $('favorite').setAttribute('aria-pressed', String(!!journal.records[id]?.favorite));
  $('favorite').textContent = journal.records[id]?.favorite ? t('main.starred') : t('main.favorite');
  $('edit-box').textContent = COLLECTION_BY_ID[id]?.personal ? t('main.edit') : t('main.write');
  $('flip-box').hidden = !inspectingCard();
  $('collection-navigation').hidden = !inspectingCard();
  for (const button of [$('collection-prev'), $('collection-next')])
    button.disabled = Boolean(cartAnimation || cameraAnimation);
  $('object-hint').textContent = inspectingCard()
    ? t('main.rotate', shelfOrder.indexOf(id) + 1, shelfOrder.length, touch ? '' : t('main.shortcuts'))
    : '';
  $('object-description').hidden = !objectDetailsOpen;
  $('object-detail').hidden = !objectDetailsOpen;
  const credits = kind === 'cartridge' ? COLLECTION_BY_ID[id].credits : null;
  const creditLinks = $('object-credits');
  creditLinks.replaceChildren();
  creditLinks.hidden = !(objectDetailsOpen && credits);
  if (credits)
    for (const [label, href, download] of [
      [t('main.author', credits.author), credits.url, false],
      [t('main.source'), credits.source, true],
      [t('main.license'), credits.license, false],
    ]) {
      if (!href) continue;
      const link = document.createElement('a');
      link.textContent = label;
      link.href = href;
      if (download) link.download = '';
      else {
        link.target = '_blank';
        link.rel = 'noopener';
      }
      if (creditLinks.childNodes.length) creditLinks.append(' · ');
      creditLinks.append(link);
    }
  $('object-more').hidden = kind !== 'cartridge';
  $('object-more').setAttribute('aria-expanded', String(objectDetailsOpen));
  $('object-more').textContent = objectDetailsOpen ? t('main.less') : t('main.more');
}
function activateObject(kind, id) {
  $('tooltip').hidden = true;
  if (state.phase === 'holding' && kind !== 'console' && kind !== 'eject') return;
  if (kind === 'cartridge') {
    chooseBox(id);
    return;
  }
  if (kind === 'info') {
    if (id === 'desk-lamp') {
      journal.settings.deskLamp = !journal.settings.deskLamp;
      roomAudio.cue('click');
      updateMood('deskLamp');
      save();
      return;
    }
    if (id === 'my-shelf') return showShelf();
    if (id === 'library') return desk.library('play');
    if (id === 'magazine' || id === 'magazines' || id === 'guides') return desk.magazine();
    if (id === 'homework' || id === 'journal') return desk.logbook();
    if (id === 'lamp' || id === 'window' || id === 'poster-orbit')
      return desk.settings({ lamp: 'lamp', window: 'weather', 'poster-orbit': 'poster' }[id]);
    if (id === 'cushion') return focusTV();
  }

  if (kind === 'screen') focusTV();
  else if (kind === 'controller') takeController();
  else if ((kind === 'console' || kind === 'eject') && state.phase === 'holding') {
    if (playable(state.id) || importable(state.id)) {
      dismissOverlays();
      insert();
    } else {
      objectDetailsOpen = true;
      renderObjectCard();
    }
  } else if (kind === 'eject' && ['parked', 'ready', 'playing', 'paused'].includes(state.phase))
    requestEject();
  else showObject(kind === 'eject' ? 'console' : kind, id);
}
$('console-open').onclick = () => showObject('console');
$('battery-file').onchange = (event) => {
  const input = event.target;
  const file = input.files[0];
  input.value = '';
  if (file) requestBattery(file);
};
async function requestBattery(file) {
  const current = game.battery(),
    panel = openedObject;
  if (!current || state.phase !== 'paused' || panel?.kind !== 'console') return;
  try {
    if (file && !/\.sav$/i.test(file.name)) throw new Error(t('main.rawSave'));
    validateBattery(file ? file.size : current.backup?.length, current.size);
    const bytes = file ? new Uint8Array(await file.arrayBuffer()) : current.backup;
    if (openedObject !== panel || state.phase !== 'paused' || game.battery()?.id !== current.id) return;
    const source = file
      ? t('main.fileName', file.name)
      : t('main.useBackup');
    desk.confirm(
      t(file ? 'main.import' : 'main.restore', gameName(state.id)),
      source + t('main.restart') + (current.size ? t('main.backup') : ''),
      file ? t('main.importRestart') : t('main.restoreRestart'),
      () => {
        if (state.phase !== 'paused' || game.battery()?.id !== current.id) return;
        rememberView();
        pendingBattery = { id: current.id, bytes };
        gameNotice = '';
        bootAutoStart = true;
        send('REBOOT');
        powerOn();
      },
    );
  } catch (error) {
    if (openedObject === panel) {
      gameNotice = error.message;
      objectDetailsOpen = true;
      renderObjectCard();
    }
  }
}
function exportGbaSave() {
  try {
    const bytes = game.exportSave();
    if (!bytes?.length) throw new Error(t('main.noSave'));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${lastGbaCartridgeId}.sav`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    gameNotice = error.message;
    if (openedObject) renderObjectCard();
  }
}
function toggleObjectDetails() {
  objectDetailsOpen = !objectDetailsOpen;
  if (openedObject) renderObjectCard();
}
$('object-close').onclick = () => {
  if (inspectingCard()) putBack();
  else closeObject(true);
};
$('object-more').onclick = toggleObjectDetails;
$('exit-tv-view').onclick = exitTVView;
$('tv-action').onclick = () => {
  tip('');
  if (controllerActive) releaseController();
  else if (state.id) takeController();
  else desk.library('play');
};
$('tv-swap').onclick = () => desk.library('play');
$('last-played').onclick = focusTV;
$('favorite').onclick = () => {
  const r = record(openedObject.id);
  r.favorite = !r.favorite;
  save();
  syncUI();
};
$('edit-box').onclick = () => desk.edit(openedObject.id);
$('flip-box').onclick = flipCartridge;
$('skip').onclick = () => {
  skip = true;
  if (cartAnimation) cartAnimation.duration = 0.001;
  if (cameraAnimation) cameraAnimation.duration = 0.001;
  syncUI();
};
$('collection-prev').onclick = () => browseCollection(-1);
$('collection-next').onclick = () => browseCollection(1);
$('menu-toggle').onclick = () => {
  const open = $('room-menu').hidden;
  releaseController();
  dismissOverlays();
  $('room-menu').hidden = !open;
  $('menu-toggle').setAttribute('aria-expanded', String(open));
  syncUI();
  if (open) $('sound-toggle').focus({ preventScroll: true });
};
const channels = ['gameVolume', 'roomVolume'];
function updateVolumes() {
  const levels = channels.map((key) => {
    const value = journal.settings[key];
    const slider = $(key);
    slider.value = value;
    slider.setAttribute('aria-valuetext', value + '%');
    slider.nextElementSibling.value = value + '%';
    return value / 100;
  });
  roomAudio.setVolumes(...levels);
  game.setSoundEnabled(soundEnabled, levels[0]);
}
function setVolume(key, value) {
  journal.settings[key] = volumeLevel(value, journal.settings[key]);
  if (!soundEnabled && value > 0) {
    soundEnabled = true;
    updateSoundButton();
    roomAudio.unlock();
  } else updateVolumes();
  save();
}
for (const key of channels) $(key).oninput = () => setVolume(key, $(key).valueAsNumber);
function updateSoundButton() {
  roomAudio.setEnabled(soundEnabled);
  updateVolumes();
  $('sound-toggle').textContent = soundEnabled ? t('main.mute') : t('main.unmute');
  $('sound-toggle').setAttribute('aria-pressed', String(!soundEnabled));
}
$('language').onchange = () => {
  const saved = setLocale($('language').value);
  localizePage();
  localizeCollection();
  renderer.domElement.setAttribute('aria-label', t('main.scene'));
  room.localize();
  desk.localize();
  updateSoundButton();
  renderCollectionShortcuts();
  syncUI();
  tip(saved ? '' : t('html.noStorage'));
};
$('sound-toggle').onclick = () => {
  soundEnabled = !soundEnabled;
  updateSoundButton();
  roomAudio.cue('click');
};
// Audio may only start inside a user gesture, so the first click or key opens the room's sound.
for (const type of ['pointerdown', 'keydown'])
  window.addEventListener(type, () => roomAudio.unlock(), { capture: true });
$('help-toggle').onclick = () => {
  const open = $('help').hidden;
  releaseController();
  dismissOverlays();
  $('help').hidden = !open;
  $('help-toggle').setAttribute('aria-expanded', String(open));
  syncUI();
  if (open) $('help-close').focus({ preventScroll: true });
};
$('help-close').onclick = () => {
  $('help').hidden = true;
  $('help-toggle').setAttribute('aria-expanded', 'false');
  renderer.domElement.focus({ preventScroll: true });
  syncUI();
};
$('reset-view').onclick = resetView;
function seatCamera(duration) {
  // Keep a walkable step between the seat and the coffee table, even after rotating a phone.
  const portrait = camera.aspect < .8;
  moveCamera(
    new THREE.Vector3(portrait ? .7 : -.12, 1.42, 1.72),
    new THREE.Vector3(-3.87, 1.62, .97),
    duration,
    portrait ? THREE.MathUtils.clamp(43 / camera.aspect, 58, 78) : 57,
  );
}
$('window-seat').onclick = () => {
  if (zoomed || inMotion()) return;
  rememberRoom('desk');
  dismissOverlays();
  explore();
  seatCamera(0.94);
  syncUI();
  tip(t('main.window'));
};
function renderCollectionShortcuts() {
  for (const cart of room.cartridges) cart.badge.visible = playable(cart.id);
  desk.render();
}
document
  .querySelectorAll('[data-object]')
  .forEach((button) => (button.onclick = () => activateObject(button.dataset.object, button.dataset.id)));

let pointerDown = null;
let canvasFirePointer = null;
function setPointer(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    (-(event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointer, camera);
}
function hitAction(event) {
  setPointer(event);
  const intersections = raycaster.intersectObjects(scene.children, true);
  for (const hit of intersections) {
    let object = hit.object;
    let visible = true;
    object.traverseAncestors((parent) => {
      if (!parent.visible) visible = false;
    });
    if (!object.visible || !visible) continue;
    while (object) {
      if (object.userData.action) return { ...hit, object };
      object = object.parent;
    }
    if (!hit.object.material?.transparent) return null;
  }
  return null;
}
renderer.domElement.addEventListener('pointerdown', (event) => {
  if (overlayOpen()) {
    pointerDown = null;
    dismissOverlays();
    return;
  }
  renderer.domElement.focus({ preventScroll: true });
  const fire = controllerActive && hitAction(event)?.object.userData.action === 'screen';
  pointerDown = { x: event.clientX, y: event.clientY, lastX: event.clientX, drag: false, fire };
  if (fire) {
    canvasFirePointer = event.pointerId;
    renderer.domElement.setPointerCapture(event.pointerId);
    game.input(' ', true);
  }
});
renderer.domElement.addEventListener('pointermove', (event) => {
  if (pointerDown) {
    if (Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y) > 5) pointerDown.drag = true;
    if (state.phase === 'holding' && !cartAnimation) {
      rotation += (event.clientX - pointerDown.lastX) * 0.012;
      activeCart().group.quaternion.copy(heldQuaternion());
    }
    pointerDown.lastX = event.clientX;
  }
  if (overlayOpen()) return;
  if (controllerActive && zoomed) {
    $('tooltip').hidden = true;
    renderer.domElement.style.cursor = 'default';
    setPointer(event);
    const hit = raycaster.intersectObject(room.screen, true)[0];
    if (hit?.uv) game.pointer(hit.uv.x, 1 - hit.uv.y);
    return;
  }
  if (controllerActive) {
    setPointer(event);
    const hit = raycaster.intersectObject(room.screen, true)[0];
    if (hit?.uv) game.pointer(hit.uv.x, 1 - hit.uv.y);
  }
  const hit = hitAction(event),
    data = hit?.object.userData;
  const actionable =
    data &&
    !cartAnimation &&
    (!zoomed || ['screen', 'controller'].includes(data.action)) &&
    (state.phase !== 'holding' || data.action === 'console' || data.action === 'eject');
  renderer.domElement.style.cursor = actionable ? 'pointer' : 'grab';
  hovered = actionable && data.action === 'cartridge' && !pointerDown ? data.gameId : null;
  $('tooltip').hidden = touch || !actionable || Boolean(pointerDown?.drag);
  if (actionable) {
    if (data.action === 'cartridge') room.prefetchCover(data.gameId);
    const labels = {
      screen: controllerActive
        ? t('main.screen')
        : zoomed
          ? ['ready', 'paused', 'playing'].includes(state.phase)
            ? t('main.clickPlay')
            : t('main.clickChoose')
          : t('main.watch'),
      cartridge:
        (playable(data.gameId) ? t('main.canPlay') : importable(data.gameId) ? t('main.canLoad') : t('main.view')) +
        gameName(data.gameId),
      console:
        state.phase === 'holding'
          ? importable(state.id) && !imported(state.id)
            ? t('main.load')
            : playable(state.id)
              ? t('main.insertCart')
              : t('main.unavailable')
          : t('main.seeConsole'),
      controller: t('main.grab'),
      eject: ['ready', 'playing', 'paused'].includes(state.phase) ? t('main.eject') : t('main.seeConsole'),
      info:
        {
          cushion: t('main.sit'),
          window: t('main.look'),
          lamp: t('main.lamp'),
          'desk-lamp': journal.settings.deskLamp ? t('main.deskOff') : t('main.deskOn'),
          homework: t('main.openDiary'),
          journal: t('main.plan'),
          library: t('main.pick'),
          'my-shelf': t('main.shelf'),
          magazine: t('main.read'),
          'poster-orbit': t('main.changePoster'),
        }[data.infoId] || t('main.inspect'),
    };
    if (!touch) $('tooltip').textContent = labels[data.action];
    $('tooltip').style.left = `${Math.min(event.clientX + 16, innerWidth - 180)}px`;
    $('tooltip').style.top = `${Math.max(8, event.clientY - 40)}px`;
  }
});
renderer.domElement.addEventListener('pointerup', (event) => {
  const clicked = pointerDown && !pointerDown.drag && !pointerDown.fire;
  pointerDown = null;
  if (!clicked || cameraAnimation || cartAnimation) return;
  const data = hitAction(event)?.object.userData;
  if (data) activateObject(data.action, data.gameId || data.infoId);
});
renderer.domElement.addEventListener('dblclick', (event) => {
  if (inspectingCard() && !cartAnimation && hitAction(event)?.object.userData.gameId === state.id)
    toggleObjectDetails();
});
renderer.domElement.addEventListener('pointerleave', () => {
  hovered = null;
  $('tooltip').hidden = true;
  if (canvasFirePointer === null) pointerDown = null;
});
renderer.domElement.addEventListener('pointercancel', () => {
  pointerDown = null;
});
window.addEventListener('pointerup', (event) => {
  pointerDown = null;
  if (event.pointerId === canvasFirePointer) {
    game.input(' ', false);
    canvasFirePointer = null;
  }
});
window.addEventListener('pointercancel', (event) => {
  if (event.pointerId === canvasFirePointer) {
    game.input(' ', false);
    canvasFirePointer = null;
  }
});
const gameplayKeys = [
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'a',
  'd',
  'w',
  's',
  'A',
  'D',
  'W',
  'S',
  ' ',
  'z',
  'Z',
  'x',
  'X',
  'q',
  'Q',
  'e',
  'E',
  'Enter',
  'Shift',
];
window.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey || dialogOpen()) return;
  if (inMotion() && event.key !== 'Escape') return;
  if (event.key === '/' && !event.repeat) {
    event.preventDefault();
    desk.library('all', true);
    return;
  }
  if (/INPUT|TEXTAREA|SELECT/.test(event.target.tagName) && event.key !== 'Escape') return;
  if (event.key === '?' && !event.repeat) {
    $('help-toggle').click();
    return;
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    if (overlayOpen()) {
      dismissOverlays();
      renderer.domElement.focus({ preventScroll: true });
      return;
    }
    if (document.fullscreenElement) {
      playView.leaveFullscreen();
      return;
    }
    if (pendingBrowse) {
      pendingBrowse = null;
      restoreInspectionView();
      return;
    }
    if (zoomed) exitTVView();
    else if (state.phase === 'holding') putBack();
    else if (roomReturn) returnToRoom();
    else if (controllerActive || (isGbaCartridge(state.id) && state.phase === 'playing')) releaseController();
    return;
  }
  if (overlayOpen()) return;
  if (
    ['-', '_', '=', '+'].includes(event.key) ||
    event.code === 'NumpadSubtract' ||
    event.code === 'NumpadAdd'
  ) {
    event.preventDefault();
    const up = ['=', '+'].includes(event.key);
    setVolume('gameVolume', journal.settings.gameVolume + (up ? 5 : -5));
    tip(t('main.volume') + journal.settings.gameVolume + '%', 1100);
    return;
  }
  if (!event.repeat && event.key.toLowerCase() === 'm') {
    $('sound-toggle').click();
    tip(soundEnabled ? t('main.on') : t('main.off'), 1100);
    return;
  }
  if (zoomed && !event.repeat && playView.shortcut(event.key.toLowerCase())) {
    event.preventDefault();
    return;
  }
  if (state.phase === 'parked' && event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault();
    powerOn();
    return;
  }
  if (state.phase === 'holding' && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    if (!event.repeat) browseCollection(event.key === 'ArrowLeft' ? -1 : 1);
    return;
  }
  if (event.key.toLowerCase() === 'f' && state.phase === 'holding' && !event.repeat) {
    flipCartridge();
    return;
  }
  if (event.key === 'Enter' && !event.repeat) {
    if (event.target instanceof HTMLButtonElement) return;
    if (controllerActive && isGbaCartridge(state.id)) {
      event.preventDefault();
      game.input('Enter', true);
      return;
    }
    event.preventDefault();
    if (state.phase === 'holding') insert();
    else if (controllerActive) releaseController();
    else if (['ready', 'paused', 'playing'].includes(state.phase)) takeController();
    return;
  }
  if (
    event.key.toLowerCase() === 'r' &&
    (controllerActive || (zoomed && ['won', 'over'].includes(gameState.phase))) &&
    !isGbaCartridge(state.id) &&
    !event.repeat
  ) {
    if (!controllerActive) takeController();
    else game.start();
    gameState = game.getState();
    syncUI();
    return;
  }
  if (controllerActive && gameplayKeys.includes(event.key)) {
    event.preventDefault();
    game.input(event.key, true);
  }
});
window.addEventListener('keyup', (event) => {
  if (gameplayKeys.includes(event.key)) game.input(event.key, false);
});
window.addEventListener('blur', releaseController);
window.addEventListener('pagehide', recordTime);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) releaseController();
});
document.querySelectorAll('#touch-controls [data-key]').forEach((button) => {
  button.addEventListener('pointerdown', (event) => {
    if (!controllerActive) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    game.input(button.dataset.key, true);
  });
  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture'])
    button.addEventListener(eventName, () => game.input(button.dataset.key, false));
});

function bootScreen(time) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#10191d';
  ctx.fillRect(0, 0, 640, 480);
  if (bootRemaining > 0.74) {
    ctx.fillStyle = '#fff1cb';
    ctx.fillRect(50, 239, 540, 4);
    return;
  }
  ctx.fillStyle = '#e4d8ac';
  ctx.font = 'bold 25px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('YOUR GAME ROOM', 320, 208);
  ctx.fillStyle = '#a8ba96';
  ctx.font = '12px monospace';
  ctx.fillText('ENTERTAINMENT SYSTEM', 320, 239);
  const progress = Math.max(0, Math.min(1, 1 - bootRemaining / 0.74));
  ctx.fillStyle = '#303b37';
  ctx.fillRect(220, 278, 200, 3);
  ctx.fillStyle = '#dfb973';
  ctx.fillRect(220, 278, 200 * progress, 3);
  ctx.globalAlpha = 0.08;
  for (let y = 0; y < 480; y += 3) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, y, 640, 1);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#97a58f';
  ctx.font = '10px monospace';
  ctx.fillText('READING CARTRIDGE' + '.'.repeat(Math.floor(time * 3) % 4), 320, 316);
}
let previous = performance.now();
function frame(now) {
  // The first rAF timestamp can precede the module's own clock reading, so never step backwards.
  const dt = Math.max(0, Math.min((now - previous) / 1000, 0.04));
  previous = now;
  clockTime += dt;
  pollPad(
    zoomed && !!state.id && !inMotion() && !overlayOpen() && document.hasFocus(),
    controllerActive,
    isGbaCartridge(state.id),
    journal.settings.pad === 'swap',
  );
  if (cameraAnimation) {
    const a = cameraAnimation;
    a.elapsed += dt;
    const t = ease(Math.min(a.elapsed / a.duration, 1));
    camera.position.lerpVectors(a.from, a.to, t);
    controls.target.lerpVectors(a.targetFrom, a.targetTo, t);
    camera.lookAt(controls.target);
    camera.fov = THREE.MathUtils.lerp(a.fovFrom, a.fovTo, t);
    camera.updateProjectionMatrix();
    if (a.elapsed >= a.duration) {
      cameraAnimation = null;
      controls.zoomTo(a.fovTo, true);
      controls.sync();
      syncUI();
    }
  } else controls.update(dt);
  if (cartAnimation || state.phase === 'holding') renderer.shadowMap.needsUpdate = true;
  kit.update(dt, skip || reducedMotion);
  for (const c of room.cartridges) {
    if (!c.upright || c.id === state.id) continue;
    const target =
      c.homePosition.z +
      (hovered === c.id && !overlayOpen() && !cartAnimation && !reducedMotion
        ? 0.082
        : journal.records[c.id]?.favorite
          ? 0.034
          : 0);
    if (Math.abs(c.group.position.z - target) > 0.0001) {
      c.group.position.z = THREE.MathUtils.damp(c.group.position.z, target, 20, dt);
      renderer.shadowMap.needsUpdate = true;
    }
  }
  if (cartAnimation) {
    const a = cartAnimation;
    a.elapsed += dt;
    const linear = Math.min(a.elapsed / a.duration, 1);
    const t = ease(linear);
    a.cart.group.position.lerpVectors(a.from, a.to, t);
    a.cart.group.position.y += Math.sin(linear * Math.PI) * a.arc;
    a.cart.group.quaternion.slerpQuaternions(a.qFrom, a.qTo, t);
    a.cart.group.scale.setScalar(THREE.MathUtils.lerp(a.sFrom, a.sTo, t));
    a.follow?.(t);
    if (linear >= 1) {
      cartAnimation = null;
      a.complete?.();
      syncUI();
    }
  } else if (state.phase === 'holding') {
    activeCart().group.scale.setScalar(heldScale());
    activeCart().group.position.copy(heldPosition());
    activeCart().group.position.y += reducedMotion ? 0 : Math.sin(clockTime * 1.3) * 0.009;
    activeCart().group.quaternion.copy(heldQuaternion());
  }
  fill.position.copy(camera.position).add(new THREE.Vector3(0, 0.3, -0.4).applyQuaternion(camera.quaternion));
  let video = canvas;
  if (state.phase === 'booting') {
    bootRemaining -= dt;
    bootScreen(clockTime);
    if (bootRemaining <= 0 && !bootLoading) finishBoot();
  } else {
    if (state.phase === 'playing') game.update(dt);
    video = game.render(clockTime, state.phase === 'parked', playView.large);
  }
  if (recordAt && performance.now() - recordAt > 15000) {
    recordTime();
    recordAt = performance.now();
  }
  // The direct output is opaque. Do not run the entire 3D pipeline behind it.
  if (playView.large) {
    playView.present();
    requestAnimationFrame(frame);
    return;
  }
  const gbaFrame = video === canvas ? null : video;
  const focusedGba = !!gbaFrame && zoomed && !cameraAnimation;
  if (!gbaFrame) screenTexture.needsUpdate = true;
  room.update(
    clockTime,
    journal.settings,
    ['booting', 'ready', 'playing', 'paused'].includes(state.phase),
    reducedMotion,
    gbaFrame,
    focusedGba,
  );
  roomAudio.updateListener(camera);
  // A focused GBA screen is already antialiased at output resolution. Running
  // bloom, tone mapping and FXAA again would wash out fine strokes and colors.
  if (focusedGba) {
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
    return;
  }
  ambientOcclusion.ssaoMaterial.uniforms.cameraProjectionMatrix.value.copy(camera.projectionMatrix);
  ambientOcclusion.ssaoMaterial.uniforms.cameraInverseProjectionMatrix.value.copy(
    camera.projectionMatrixInverse,
  );
  composer.render();
  requestAnimationFrame(frame);
}
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  setQuality(journal.settings.quality);
  if (zoomed) centerTV(0.08);
  else if (roomReturn && !inMotion() && state.phase !== 'holding') {
    if (roomReturn.place === 'desk') seatCamera(0.08);
    else shelfCamera(0.08);
  }
});
renderer.domElement.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  $('fatal').hidden = false;
  $('fatal').querySelector('p').textContent = t('main.lost');
});
updateMood();
room.medals(Object.values(journal.records).filter((r) => r.won).length);
updateSoundButton();
syncUI();
$('loading').hidden = true;
document.body.dataset.phase = 'room';
requestAnimationFrame(frame);
// Covers wait until the room has painted, then trickle in a few at a time.
setTimeout(() => room.loadCovers(), 800);
