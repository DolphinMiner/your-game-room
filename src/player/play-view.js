import { t } from '../i18n/index.js';
import { createPixelScaler } from './pixel-scaler.js';

// Leave space for both hands on touch screens. Desktop uses the largest uncut
// image possible, independent of the resolution of the 3D room.
export function fitScreen(width, height, gba, touch) {
  const aspect = gba ? 3 / 2 : 4 / 3;
  const landscape = touch && width > height;
  const side = landscape ? (width <= 780 ? 110 : 156) : 0;
  const bottom = touch && !landscape ? 245 : 0;
  const maxWidth = Math.max(1, width - side * 2);
  const maxHeight = Math.max(1, height - bottom);
  const h = Math.min(maxHeight, maxWidth / aspect);
  const w = h * aspect;
  return { width: w, height: h, left: (width - w) / 2, top: (maxHeight - h) / 2 };
}

export function createPlayView({ game, journal, touch, save, sync, tip, focus, blocked, dismiss, resume }) {
  const $ = (id) => document.getElementById(id);
  const pixels = $('play-pixels'),
    stage = $('play-stage'),
    bar = $('tv-focus-hint');
  const full = $('tv-full'),
    mode = $('tv-mode');
  let large = false,
    gba = false,
    idleTimer,
    held = null;
  let scaler,
    scaledSource = null;
  // Keep exactly one emulator framebuffer. Filtering never resizes that canvas
  // or resets a game. Fall back to native display if WebGL is unavailable.
  function drawFrame() {
    if (!scaledSource) return;
    if (!scaler.draw(scaledSource)) {
      pixels.replaceChildren(scaledSource);
      scaledSource = null;
      scaler = null;
      stage.dataset.filter = 'pixel';
      tip(t('play-view.fallback'));
    }
  }
  const supported = !!(document.fullscreenEnabled && document.documentElement.requestFullscreen);
  const active = () => document.body.classList.contains('controlling');
  function layout() {
    if (!large) return;
    const box = fitScreen(innerWidth, innerHeight, gba, touch);
    if (scaledSource) {
      scaler.resize(box.height, devicePixelRatio);
      drawFrame();
    }
    for (const [key, value] of Object.entries(box)) pixels.style[key] = value + 'px';
    const rail = !touch && box.left >= 44 && innerHeight > 480;
    document.body.classList.toggle('side-rail', rail);
    document.body.classList.toggle('narrow-rail', rail && box.left < 90);
    document.body.style.setProperty('--play-margin', box.left + 'px');
    stage.classList.toggle('short', touch && innerHeight >= innerWidth && box.top < 42);
    stage.style.setProperty('--gap-top', box.top + 'px');
    stage.style.setProperty('--gutter', box.left + 'px');
    $('play-label').hidden = touch ? innerWidth > innerHeight || box.top < 80 : box.left < 158;
  }
  function wake() {
    clearTimeout(idleTimer);
    document.body.classList.remove('hud-idle');
    if (!touch && active() && !bar.hidden)
      idleTimer = setTimeout(() => {
        if (active() && !blocked() && !bar.matches(':focus-within')) document.body.classList.add('hud-idle');
      }, 2700);
  }
  function fullLabel() {
    const on = !!document.fullscreenElement;
    full.textContent = on ? t('play-view.exit') : t('play-view.full');
    full.title = full.textContent + ' (F)';
  }
  function updateFull() {
    fullLabel();
    document.body.classList.toggle('native-full', !!document.fullscreenElement);
    layout();
    wake();
  }
  async function leaveFullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
  }
  function changeView() {
    journal.settings.display = large ? 'tv' : 'large';
    save();
    sync();
    focus();
    wake();
  }
  async function toggleFull() {
    if (document.fullscreenElement) {
      await leaveFullscreen();
      focus();
      return;
    }
    if (!large) changeView();
    if (!supported) {
      tip(t('play-view.unsupported'));
      return;
    }
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      tip(t('play-view.blocked'));
    }
    focus();
    wake();
  }
  document.addEventListener('fullscreenchange', updateFull);
  mode.onclick = changeView;
  full.onclick = toggleFull;
  window.addEventListener('resize', layout);
  window.addEventListener(
    'pointermove',
    (event) => {
      // Steering the paddle or ship with the mouse should not reopen controls.
      if (bar.hidden) return;
      const steer = !gba && ['invaders', 'breaker'].includes(game.getState().id);
      if (
        large &&
        steer &&
        document.body.classList.contains('hud-idle') &&
        event.target === pixels.firstChild &&
        event.clientY < innerHeight - 100 &&
        event.clientX < innerWidth - 105
      )
        return;
      wake();
    },
    { passive: true },
  );
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && !bar.hidden) wake();
  });
  bar.addEventListener('focusin', wake);
  stage.addEventListener('pointerdown', () => {
    if (blocked()) dismiss();
  });
  bar.addEventListener('focusout', wake);
  function move(event) {
    const r = pixels.getBoundingClientRect();
    game.pointer((event.clientX - r.x) / r.width, (event.clientY - r.y) / r.height);
  }
  pixels.addEventListener('pointermove', (e) => {
    if (active() && !blocked()) move(e);
  });
  pixels.addEventListener('pointerdown', (e) => {
    if (blocked() || !e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    focus();
    if (!active()) {
      resume();
      return;
    }
    move(e);
    held = e.pointerId;
    pixels.setPointerCapture(held);
    game.input(' ', true);
  });
  function release() {
    if (held !== null) game.input(' ', false);
    held = null;
  }
  pixels.addEventListener('lostpointercapture', (e) => {
    if (e.pointerId === held) release();
  });
  updateFull();
  return {
    get large() {
      return large;
    },
    leaveFullscreen,
    present() {
      if (active()) drawFrame();
    },
    shortcut(key) {
      if (bar.hidden || mode.hidden) return false;
      if (key === 'h' && gba) {
        journal.settings.filter = 'clear';
        save();
        sync();
        if (!large || scaledSource) tip(t('play-view.hd'), 1500);
      } else if (key === 'v') changeView();
      else if (key === 'f') toggleFull();
      else if (key === 'p') $('tv-action').click();
      else return false;
      return true;
    },
    update({ watching, hasGame, isGba, name, paused }) {
      const enabled = watching && hasGame;
      gba = isGba;
      const next = enabled && journal.settings.display !== 'tv';
      const changed = next !== large;
      large = next;
      if (!active() || changed) release();
      fullLabel();
      mode.hidden = !enabled;
      full.hidden = !enabled || !supported;
      mode.textContent = large ? t('play-view.tv') : t('play-view.large');
      mode.title = (large ? t('play-view.back') : t('play-view.expand')) + ' (V)';
      $('tv-action').title = $('tv-action').textContent + ' (P)';
      document.body.classList.toggle('big-play', large);
      document.body.classList.toggle('in-game', enabled);
      stage.hidden = !large;
      scaledSource = null;
      if (large) {
        const source = game.video();
        const enhanced = gba && journal.settings.filter === 'clear';
        if (enhanced && scaler === undefined) scaler = createPixelScaler();
        if (enhanced && scaler) scaledSource = source;
        const display = scaledSource ? scaler.canvas : source;
        if (pixels.firstChild !== display) pixels.replaceChildren(display);
        stage.dataset.filter = enhanced && !scaler ? 'pixel' : journal.settings.filter;
        stage.dataset.format = gba ? 'gba' : 'original';
        $('play-name').textContent = name;
        pixels.setAttribute('aria-label', name + t('play-view.label'));
        $('paused-label').hidden = !gba || !paused || blocked();
        layout();
      } else {
        document.body.classList.remove('side-rail', 'narrow-rail');
        if (pixels.firstChild) pixels.replaceChildren();
      }
      wake();
    },
  };
}
