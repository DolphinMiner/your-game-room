import test from 'node:test';
import assert from 'node:assert/strict';
import { bounceCircleRect, canTurn, chooseFood, stepSnake } from '../src/games/game-logic.js';
import { createGame, GAME_INFO } from '../src/games/games.js';

test('brick hit from below reflects vertically without pulling the ball through it', () => {
  const ball = { x: 25, y: 34, r: 6, vx: 40, vy: -100 };
  assert.equal(bounceCircleRect(ball, { x: 10, y: 10, w: 40, h: 20 }), true);
  assert.equal(ball.vy, 100); assert.equal(ball.vx, 40); assert.equal(ball.y, 36);
});
test('side hit reflects horizontally, an outgoing overlap cannot reflect twice', () => {
  const ball = { x: 8, y: 20, r: 4, vx: 80, vy: 30 };
  const brick = { x: 10, y: 10, w: 40, h: 20 };
  assert.equal(bounceCircleRect(ball, brick), true);
  assert.equal(ball.vx, -80); assert.equal(ball.vy, 30);
  bounceCircleRect(ball, brick); assert.equal(ball.vx, -80);
  assert.equal(bounceCircleRect({ ...ball, x: 0 }, brick), false);
});
test('snake cannot reverse against the committed direction during rapid input', () => {
  const committed = { x: 1, y: 0 };
  assert.equal(canTurn(committed, { x: 0, y: -1 }), true);
  assert.equal(canTurn(committed, { x: -1, y: 0 }), false);
});
test('snake eats and grows exactly once, and dies at the wall', () => {
  const body = [{ x: 2, y: 1 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
  const eat = stepSnake(body, { x: 1, y: 0 }, { x: 3, y: 1 }, 4, 4);
  assert.equal(eat.ate, true); assert.equal(eat.body.length, 4); assert.equal(eat.dead, false);
  assert.equal(stepSnake(eat.body, { x: 1, y: 0 }, { x: 0, y: 0 }, 4, 4).dead, true);
});
test('snake may enter the vacating tail, but may not enter another body cell', () => {
  const loop = [{ x: 1, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 2 }, { x: 2, y: 1 }];
  assert.equal(stepSnake(loop, { x: 1, y: 0 }, { x: 0, y: 0 }, 4, 4).dead, false);
  assert.equal(stepSnake(loop, { x: 0, y: 1 }, { x: 0, y: 0 }, 4, 4).dead, true);
});
test('food never overlaps snake and a completely full board terminates', () => {
  const body = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }];
  assert.deepEqual(chooseFood(body, 2, 2), { x: 1, y: 1 });
  assert.equal(chooseFood([...body, { x: 1, y: 1 }], 2, 2), null);
});
test('public lifecycle supports cartridge replacement, pausing, losing, and retry without browser storage', t => {
  // Keep the next fruit off the snake's path after the initial 100 points.
  t.mock.method(Math, 'random', () => 0);
  const events = [];
  const game = createGame({ getContext: () => ({}) }, { onState: state => events.push(state) });
  for (const id of Object.keys(GAME_INFO)) { game.select(id); assert.equal(game.getState().phase, 'title'); game.start(); assert.equal(game.getState().phase, 'playing'); }
  game.select('snake'); game.start();
  game.pause(true); const paused = game.getState(); for (let i = 0; i < 100; i++) game.update(.05);
  assert.deepEqual(game.getState(), paused);
  game.pause(false); for (let i = 0; i < 150; i++) game.update(.05);
  assert.equal(game.getState().phase, 'over'); assert.equal(game.getState().score, 100);
  game.input(' ', true); assert.equal(game.getState().phase, 'playing'); assert.equal(game.getState().score, 0);
  game.stop(); assert.equal(game.getState().phase, 'idle'); assert.equal(game.getState().id, null);
  assert.ok(events.some(e => e.best >= 100));
});
test('two turns before the next frame cannot send the snake into its own neck', () => {
  const game = createGame({ getContext: () => ({}) });
  game.select('snake'); game.start();
  game.input('ArrowUp', true); game.input('ArrowLeft', true);
  for (let i = 0; i < 4; i++) game.update(.05);
  assert.equal(game.getState().phase, 'playing');
});
test('a fire tap between frames shoots once, while holding repeats after the cooldown', () => {
  const sounds = [];
  const game = createGame({ getContext: () => ({}) }, { onSound: sound => sounds.push(sound) });
  game.select('invaders'); game.start();
  game.input(' ', true); game.input(' ', false);
  assert.equal(sounds.filter(s => s === 'shoot').length, 1);
  game.update(.05);
  assert.equal(sounds.filter(s => s === 'shoot').length, 1);
  game.input(' ', true);
  for (let i = 0; i < 3; i++) game.update(.05);
  assert.equal(sounds.filter(s => s === 'shoot').length, 2);
  game.pause(true);
  for (let i = 0; i < 10; i++) game.update(.05);
  assert.equal(sounds.filter(s => s === 'shoot').length, 2);
});
