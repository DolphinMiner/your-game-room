import { t } from '../i18n/index.js';
import { COLLECTION_BY_ID } from '../library/collection.js';
import { bounceCircleRect, canTurn, chooseFood, clamp, stepSnake } from './game-logic.js';

import { summerGames, startSummer, summerInput, moveLetter, paintSummer } from './summer-games.js';
export const GAME_INFO = {
  ...summerGames,
  breaker: { title: 'NEON BREAKER', get subtitle() { return t('games.breakerSubtitle'); }, get genre() { return t('games.breakerGenre'); }, year: '1988', color: '#fa8554', get controls() { return t('games.breakerControls'); }, get description() { return t('games.breakerDesc'); } },
  invaders: { title: 'STAR SIGNAL', get subtitle() { return t('games.invadersSubtitle'); }, get genre() { return t('games.invadersGenre'); }, year: '1986', color: '#78bce5', get controls() { return t('games.invadersControls'); }, get description() { return t('games.invadersDesc'); } },
  snake: { title: 'SNAKE CLUB', get subtitle() { return t('games.snakeSubtitle'); }, get genre() { return t('games.snakeGenre'); }, year: '1991', color: '#becb70', get controls() { return t('games.snakeControls'); }, get description() { return t('games.snakeDesc'); } },
};

const W = 640, H = 480;
const normalKey = key => ({ KeyA: 'a', KeyD: 'd', KeyW: 'w', KeyS: 's', Space: ' ', Spacebar: ' ' })[key] || key?.toLowerCase();
const stars = Array.from({ length: 85 }, (_, i) => ({ x: (i * 173 + 37) % W, y: (i * 107 + 13) % H, size: i % 7 === 0 ? 2 : 1 }));

export function createGame(canvas, { onState = () => {}, onSound = () => {} } = {}) {
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const keys = new Set();
  let id = null, phase = 'idle', score = 0, best = 0, lives = 3, elapsed = 0;
  let game = {}, particles = [], pointerX = null;

  function getState() { return { id, phase, score, best, lives, ...((id === 'snake') ? { collected: game.collected || 0, target: 20 } : {}) }; }
  function notify() { onState(getState()); }
  function setPhase(value) { phase = value; notify(); }
  function addScore(value) {
    score += value;
    if (score > best) {
      best = score;
      try { localStorage.setItem(`after-school-best-${id}`, String(best)); } catch { /* Storage is optional. */ }
    }
    notify();
  }
  function burst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) particles.push({ x, y, vx: (Math.random() - .5) * 200, vy: (Math.random() - .5) * 200, life: .3 + Math.random() * .35, color });
  }
  function finish(won) { keys.clear(); setPhase(won ? 'won' : 'over'); onSound(won ? 'win' : 'lose'); }
  function resetBall() { game.ball = { x: game.paddle.x + game.paddle.w / 2, y: game.paddle.y - 9, r: 6, vx: 145, vy: -270 }; game.launched = false; }
  function setup() {
    score = 0; lives = id === 'snake' ? 1 : 3; elapsed = 0; particles = []; keys.clear(); pointerX = null;
    if (summerGames[id])game=startSummer(id);
    else if (id === 'breaker') {
      game = { paddle: { x: 270, y: 412, w: 100, h: 12 }, launched: false, bricks: [] };
      for (let row = 0; row < 5; row++) for (let col = 0; col < 10; col++) game.bricks.push({ x: 35 + col * 57, y: 98 + row * 25, w: 52, h: 18, row, alive: true });
      resetBall();
    } else if (id === 'invaders') {
      game = { x: W / 2, enemies: [], shots: [], bombs: [], dir: 1, cooldown: 0, bombTimer: 1.4, invulnerable: 0 };
      for (let row = 0; row < 4; row++) for (let col = 0; col < 8; col++) game.enemies.push({ x: 110 + col * 55, y: 100 + row * 37, row });
    } else {
      game = { body: [{ x: 7, y: 7 }, { x: 6, y: 7 }, { x: 5, y: 7 }], dir: { x: 1, y: 0 }, next: { x: 1, y: 0 }, clock: 0, collected: 0 };
      game.food = { x: 13, y: 7 };
    }
  }
  function select(value) {
    if (!GAME_INFO[value]) throw new RangeError(`Unknown game: ${value}`);
    id = value;
    try {
      const saved = Number(localStorage.getItem(`after-school-best-${id}`));
      best = Number.isFinite(saved) ? Math.max(0, saved) : 0;
    } catch { best = 0; }
    setup(); setPhase('title');
  }
  function start() { if (!id) return; setup(); setPhase('playing'); onSound('start'); }
  function pause(value = true) {
    keys.clear(); pointerX = null;
    if (value && phase === 'playing') setPhase('paused');
    else if (!value && phase === 'paused') setPhase('playing');
  }
  function stop() { id = null; game = {}; keys.clear(); particles = []; score = 0; setPhase('idle'); }
  function launch() { if (id === 'breaker' && !game.launched) { game.launched = true; onSound('shoot'); } }
  function fireInvaders() {
    if (game.cooldown > 0) return;
    game.shots.push({ x: game.x, y: 402 }); game.cooldown = .19; onSound('shoot');
  }
  function input(raw, down) {
    const key = normalKey(raw);
    if (!down) { keys.delete(key); return; }
    const fresh = !keys.has(key); keys.add(key);
    if (fresh && (key === ' ' || key === 'enter') && ['title', 'over', 'won'].includes(phase)) { start(); return; }
    if (phase !== 'playing') return;
    if (fresh && summerGames[id]) {
      const event=summerInput(id,game,key);
      if(!event)return;
      if(event.score)addScore(event.score);
      if(event.won)finish(true);
      else if(event.miss && --lives===0)finish(false);
      else {onSound(event.sound);notify();}
      return;
    }
    if (id === 'breaker' && key === ' ') launch();
    if (id === 'invaders' && fresh && (key === ' ' || key === 'enter')) fireInvaders();
    if (id === 'snake') {
      const next = ({ arrowleft: { x: -1, y: 0 }, a: { x: -1, y: 0 }, arrowright: { x: 1, y: 0 }, d: { x: 1, y: 0 }, arrowup: { x: 0, y: -1 }, w: { x: 0, y: -1 }, arrowdown: { x: 0, y: 1 }, s: { x: 0, y: 1 } })[key];
      if (next && canTurn(game.dir, next)) game.next = next;
    }
  }
  function pointer(x) { pointerX = clamp(x, 0, 1) * W; }
  function movePlayer(dt, x, halfWidth, speed) {
    const direction = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
    if (direction) { pointerX = null; return clamp(x + direction * speed * dt, halfWidth + 26, W - halfWidth - 26); }
    return pointerX === null ? x : clamp(pointerX, halfWidth + 26, W - halfWidth - 26);
  }
  function updateBreaker(dt) {
    const { paddle, ball, bricks } = game;
    paddle.x = movePlayer(dt, paddle.x + paddle.w / 2, paddle.w / 2, 400) - paddle.w / 2;
    if (!game.launched) { ball.x = paddle.x + paddle.w / 2; ball.y = paddle.y - 9; return; }
    const steps = Math.ceil(dt * Math.hypot(ball.vx, ball.vy) / 5);
    for (let i = 0; i < steps && phase === 'playing'; i++) {
      ball.x += ball.vx * dt / steps; ball.y += ball.vy * dt / steps;
      if (ball.x < 26 + ball.r) { ball.x = 26 + ball.r; ball.vx = Math.abs(ball.vx); }
      if (ball.x > W - 26 - ball.r) { ball.x = W - 26 - ball.r; ball.vx = -Math.abs(ball.vx); }
      if (ball.y < 70 + ball.r) { ball.y = 70 + ball.r; ball.vy = Math.abs(ball.vy); }
      if (ball.vy > 0 && bounceCircleRect(ball, paddle)) {
        const offset = clamp((ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2), -.95, .95);
        const speed = Math.min(450, Math.hypot(ball.vx, ball.vy) + 3);
        ball.vx = offset * speed * .82; ball.vy = -Math.sqrt(speed * speed - ball.vx * ball.vx); onSound('bounce');
      }
      for (const brick of bricks) if (brick.alive && bounceCircleRect(ball, brick)) {
        brick.alive = false; burst(brick.x + brick.w / 2, brick.y + brick.h / 2, ['#ffae71', '#f97379', '#df7fb6', '#8b9bf2', '#7cd4cd'][brick.row]); addScore((5 - brick.row) * 20); onSound('hit');
        if (bricks.every(b => !b.alive)) finish(true);
        break;
      }
      if (ball.y > H + ball.r) {
        lives--; notify();
        if (!lives) finish(false); else { onSound('lose'); resetBall(); }
        break;
      }
    }
  }
  function updateInvaders(dt) {
    game.x = movePlayer(dt, game.x, 17, 275);
    game.cooldown -= dt; game.bombTimer -= dt; game.invulnerable = Math.max(0, game.invulnerable - dt);
    if (keys.has(' ') || keys.has('enter')) fireInvaders();
    const speed = 25 + (32 - game.enemies.length) * 2;
    for (const e of game.enemies) e.x += game.dir * speed * dt;
    if (game.enemies.some(e => e.x < 46 || e.x > W - 46)) {
      game.dir *= -1;
      for (const e of game.enemies) { e.x = clamp(e.x, 46, W - 46); e.y += 17; }
    }
    if (game.enemies.some(e => e.y >= 388)) { finish(false); return; }
    if (game.bombTimer <= 0 && game.enemies.length) {
      const e = game.enemies[Math.floor(Math.random() * game.enemies.length)]; game.bombs.push({ x: e.x, y: e.y + 13 });
      game.bombTimer = Math.max(.36, .85 - (32 - game.enemies.length) * .012);
    }
    for (const shot of game.shots) {
      shot.y -= dt * 440;
      const index = game.enemies.findIndex(e => Math.abs(e.x - shot.x) < 19 && Math.abs(e.y - shot.y) < 16);
      if (index !== -1) { const [e] = game.enemies.splice(index, 1); shot.y = -100; burst(e.x, e.y, '#a3d9e3'); addScore((4 - e.row) * 25); onSound('hit'); }
    }
    game.shots = game.shots.filter(s => s.y > 65);
    if (!game.enemies.length) { finish(true); return; }
    for (const bomb of game.bombs) {
      bomb.y += dt * 175;
      if (game.invulnerable <= 0 && Math.abs(bomb.x - game.x) < 19 && Math.abs(bomb.y - 417) < 15) {
        bomb.y = H + 20; lives--; game.invulnerable = 1.3; burst(game.x, 417, '#f9946c', 22); notify();
        if (!lives) { finish(false); return; } onSound('lose');
      }
    }
    game.bombs = game.bombs.filter(b => b.y < H + 10);
  }
  function updateSnake(dt) {
    game.clock += dt;
    const stepTime = Math.max(.085, .155 - game.collected * .003);
    while (game.clock >= stepTime && phase === 'playing') {
      game.clock -= stepTime; game.dir = game.next;
      const next = stepSnake(game.body, game.dir, game.food, 26, 16);
      if (next.dead) { lives = 0; finish(false); return; }
      game.body = next.body;
      if (next.ate) {
        game.collected++; addScore(100); onSound('eat'); burst(60 + game.food.x * 20 + 10, 100 + game.food.y * 20 + 10, '#e7bc72');
        if (game.collected >= 20) { finish(true); return; }
        game.food = chooseFood(game.body, 26, 16);
        if (!game.food) finish(true);
      }
    }
  }
  function update(dt) {
    dt = clamp(Number(dt) || 0, 0, .05); elapsed += dt;
    if (phase !== 'paused') particles = particles.filter(p => { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += dt * 100; return p.life > 0; });
    if (phase !== 'playing') return;
    if (id === 'breaker') updateBreaker(dt);
    else if (id === 'invaders') updateInvaders(dt);
    else if(id==='post')moveLetter(game,dt);
    else if(id==='snake')updateSnake(dt);
  }

  function text(label, x, y, size = 16, color = '#f1e5c9', align = 'left') {
    ctx.font = `bold ${size}px "Courier New", monospace`; ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(label, Math.round(x), Math.round(y));
  }
  function rect(x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function pixelSprite(pattern, x, y, scale, color) {
    ctx.fillStyle = color;
    pattern.forEach((row, yy) => [...row].forEach((p, xx) => { if (p === '1') ctx.fillRect(Math.round(x + xx * scale), Math.round(y + yy * scale), scale, scale); }));
  }
  const alienPattern = ['00100100','00011000','00111100','01111110','11011011','11111111','00100100','01000010'];
  function drawBreaker(time) {
    rect(0, 0, W, H, '#101a2c');
    const gradient = ctx.createLinearGradient(0, 70, 0, H); gradient.addColorStop(0, '#212239'); gradient.addColorStop(1, '#101c2e'); ctx.fillStyle = gradient; ctx.fillRect(26, 70, W - 52, H - 70);
    ctx.strokeStyle = '#293549'; ctx.lineWidth = 1;
    for (let x = -W; x < W * 2; x += 75) { ctx.beginPath(); ctx.moveTo(W / 2 + (x - W / 2) * .08, 240); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 260; y < H; y += (y - 230) * .35) { ctx.beginPath(); ctx.moveTo(26, y); ctx.lineTo(W - 26, y); ctx.stroke(); }
    rect(22, 66, 4, H - 66, '#64aaa8'); rect(W - 26, 66, 4, H - 66, '#64aaa8');
    rect(22, 66, W - 44, 3, '#64aaa8');
    const colors = ['#ffae71', '#f97379', '#df7fb6', '#8b9bf2', '#7cd4cd'];
    for (const b of game.bricks) if (b.alive) { rect(b.x, b.y + 3, b.w, b.h, '#060c17'); rect(b.x, b.y, b.w, b.h, colors[b.row]); rect(b.x + 2, b.y + 2, b.w - 4, 3, '#ffffff48'); rect(b.x + 3, b.y + b.h - 4, b.w - 6, 2, '#00000030'); }
    const p = game.paddle, ball = game.ball;
    ctx.shadowColor = '#81dad4'; ctx.shadowBlur = 12; rect(p.x, p.y, p.w, p.h, '#a7e7dd'); ctx.shadowBlur = 0;
    rect(p.x, p.y, 10, p.h, '#ff9e71'); rect(p.x + p.w - 10, p.y, 10, p.h, '#ff9e71');
    ctx.shadowColor = '#ffdfab'; ctx.shadowBlur = 14; rect(ball.x - 5, ball.y - 5, 10, 10, '#fff4d5'); ctx.shadowBlur = 0;
    if (phase === 'playing' && !game.launched) text(t('games.launch'), W / 2, 355, 17, Math.sin(time * 4) > -.5 ? '#e7d4b8' : '#79847f', 'center');
  }
  function drawInvaders(time) {
    rect(0, 0, W, H, '#0b1527');
    for (const star of stars) { ctx.globalAlpha = .3 + .6 * (.5 + .5 * Math.sin(star.x + time * 1.5)); rect(star.x, (star.y + time * (star.size * 3)) % H, star.size, star.size, '#bbd1e3'); } ctx.globalAlpha = 1;
    ctx.strokeStyle = '#28384d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(544, 359, 140, Math.PI, Math.PI * 2); ctx.stroke();
    rect(26, 445, W - 52, 2, '#4c707e');
    for (const e of game.enemies) pixelSprite(alienPattern, e.x - 16, e.y - 16, 4, ['#f4b684', '#d292c4', '#a1b3ee', '#83d0d7'][e.row]);
    if (!game.invulnerable || Math.floor(time * 14) % 2) pixelSprite(['0001000','0011100','0011100','0111110','1111111','1101011'], game.x - 17, 404, 5, '#cde7dd');
    for (const shot of game.shots) { rect(shot.x - 2, shot.y, 4, 13, '#ffdd99'); rect(shot.x - 1, shot.y + 9, 2, 12, '#f49875'); }
    for (const bomb of game.bombs) { rect(bomb.x - 2, bomb.y, 4, 11, '#f5939b'); rect(bomb.x + 2, bomb.y + 7, 3, 7, '#f5939b'); }
  }
  function drawSnake(time) {
    rect(0, 0, W, H, '#142c2a');
    rect(48, 88, 544, 344, '#658669'); rect(53, 93, 534, 334, '#1e3b34');
    rect(60, 100, 520, 320, '#9eaf78');
    for (let y = 0; y < 16; y++) for (let x = 0; x < 26; x++) if ((x + y) % 2) rect(60 + x * 20, 100 + y * 20, 20, 20, '#97a972');
    game.body.forEach((p, i) => { const x = 60 + p.x * 20, y = 100 + p.y * 20; rect(x + 1, y + 2, 18, 18, '#5c754b'); rect(x + 1, y + 1, 18, 16, i ? '#345741' : '#214834'); rect(x + 3, y + 2, 13, 3, '#ffffff16'); });
    const head = game.body[0], hx = 60 + head.x * 20, hy = 100 + head.y * 20;
    if (game.dir.x) { rect(hx + (game.dir.x > 0 ? 13 : 4), hy + 4, 3, 3, '#e1dfa4'); rect(hx + (game.dir.x > 0 ? 13 : 4), hy + 12, 3, 3, '#e1dfa4'); }
    else { rect(hx + 4, hy + (game.dir.y > 0 ? 12 : 4), 3, 3, '#e1dfa4'); rect(hx + 12, hy + (game.dir.y > 0 ? 12 : 4), 3, 3, '#e1dfa4'); }
    if (game.food) {
      const x = 60 + game.food.x * 20, y = 100 + game.food.y * 20;
      rect(x + 4, y + 6, 13, 12, '#ad5946'); rect(x + 6, y + 4, 9, 14, '#bf6b4e'); rect(x + 6, y + 6, 3, 4, '#e0ae76'); rect(x + 10, y + 1, 3, 5, '#345741'); rect(x + 13, y + 1, 4, 2, '#345741');
    }
    text(t('games.fruit', String(game.collected).padStart(2, '0')), W / 2, 456, 16, '#d4d6a1', 'center');
  }
  function overlay(time) {
    if (phase === 'playing') return;
    rect(0, 65, W, H - 65, '#071017c9');
    if (phase === 'title') {
      const info = GAME_INFO[id];
      text(t('games.originals'), W / 2, 145, 13, '#9faaa4', 'center');
      ctx.shadowColor = info.color; ctx.shadowBlur = 14;
      text(COLLECTION_BY_ID[id].title, W / 2, 212, 43, info.color, 'center'); ctx.shadowBlur = 0;
      text(info.subtitle, W / 2, 244, 14, '#c1c4b5', 'center');
      text(t('games.start'), W / 2, 320, 20, Math.sin(time * 3) > -.6 ? '#f2e4c6' : '#858779', 'center');
      text(info.hint || (id === 'snake' ? t('games.snakeHint') : id === 'breaker' ? t('games.breakerHint') : t('games.invadersHint')), W / 2, 366, 13, '#a5b3b5', 'center');
      text(t('games.copyright', info.year), W / 2, 421, 12, '#82908e', 'center');
    } else if (phase === 'paused') {
      text(t('games.paused'), W / 2, 235, 42, '#e3d5b7', 'center'); text(t('games.waiting'), W / 2, 272, 14, '#98a7a4', 'center');
    } else {
      text(phase === 'won' ? t('games.won') : t('games.lost'), W / 2, 205, 43, phase === 'won' ? '#b5dba0' : '#f3a47d', 'center');
      text(id === 'snake' && phase === 'won' ? t('games.garden') : phase === 'won' ? t('games.thanks') : t('games.retry'), W / 2, 242, 15, '#d2d0bc', 'center');
      text(t('games.score', String(score).padStart(6, '0')), W / 2, 293, 24, '#ede0c2', 'center');
      text(t('games.best', String(best).padStart(6, '0')), W / 2, 322, 15, '#a1afa5', 'center');
      text(t('games.again'), W / 2, 386, 15, Math.sin(time * 3) > -.6 ? '#e4d6ba' : '#7e8b81', 'center');
    }
  }
  function render(time = elapsed, parked = false, clean = false) {
    ctx.save(); ctx.imageSmoothingEnabled = false;
    if (!id) {
      rect(0, 0, W, H, '#101f31');
      for (let y = 0; y < H; y += 4) { const shade = Math.floor(24 + Math.sin(y * 71 + time * 4) * 8); rect(0, y, W, 2, `rgba(${shade},${shade + 12},${shade + 20},.4)`); }
      text('AV 1', 42, 55, 22, '#9cceab');
      text(parked ? t('games.inserted') : t('games.pick'), W / 2, 243, 43, '#b8c3bc', 'center');
      text(parked ? t('games.power') : t('games.library'), W / 2, 295, 22, '#798b94', 'center');
      text(parked ? t('games.standby') : t('games.noSignal'), 598, 445, 14, '#a6b6b7', 'right');
    } else {
      if (summerGames[id])paintSummer(id,game,rect,text); else if (id === 'breaker') drawBreaker(time); else if (id === 'invaders') drawInvaders(time); else drawSnake(time);
      for (const p of particles) { ctx.globalAlpha = Math.min(1, p.life * 3); rect(p.x, p.y, 3, 3, p.color); } ctx.globalAlpha = 1;
      rect(0, 0, W, 65, '#101a26');
      text('1UP', 30, 26, 13, GAME_INFO[id].color); text(String(score).padStart(6, '0'), 30, 49, 21, '#e7dfcb');
      text(t('games.record'), W / 2, 26, 12, '#93aaa5', 'center'); text(String(best).padStart(6, '0'), W / 2, 49, 21, '#e7dfcb', 'center');
      text(id === 'snake' ? t('games.club') : t('games.lives'), 610, 26, 12, '#93aaa5', 'right');
      text(id === 'snake' ? '01' : '◆ '.repeat(Math.max(0, lives)).trim(), 610, 49, 20, GAME_INFO[id].color, 'right');
      overlay(time);
    }
    if (clean) { ctx.restore(); return; }
    for (let y = 0; y < H; y += 3) rect(0, y, W, 1, '#00000023');
    const vignette = ctx.createRadialGradient(W / 2, H / 2, 110, W / 2, H / 2, 400); vignette.addColorStop(0, '#00000000'); vignette.addColorStop(1, '#00000065'); ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  return { select, start, pause, stop, update, render, input, pointer, getState };
}
