import test from 'node:test';
import assert from 'node:assert/strict';
import { createDetailCache, createLoadQueue } from '../src/library/cover-queue.js';

function deferredLoader() {
  const calls = [], pending = new Map();
  const load = url => { calls.push(url); return new Promise((resolve, reject) => pending.set(url, { resolve, reject })); };
  return { load, calls, finish: url => pending.get(url).resolve(`image:${url}`), fail: url => pending.get(url).reject(new Error('404')) };
}
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

test('only a few covers load at once', async () => {
  const loader = deferredLoader(), queue = createLoadQueue(loader.load, 2);
  ['a', 'b', 'c', 'd'].forEach(url => queue.request(url));
  await tick();
  assert.deepEqual(loader.calls, ['a', 'b']);
  assert.equal(queue.waiting, 2);
  loader.finish('a'); await tick(); await tick();
  assert.deepEqual(loader.calls, ['a', 'b', 'c']);
});

test('a box being looked at jumps the queue', async () => {
  const loader = deferredLoader(), queue = createLoadQueue(loader.load, 1);
  ['a', 'b', 'c', 'd'].forEach(url => queue.request(url));
  queue.request('d', true);
  await tick();
  loader.finish('a'); await tick(); await tick();
  assert.deepEqual(loader.calls, ['a', 'd']);
});

test('repeated requests share one load and one result', async () => {
  const loader = deferredLoader(), queue = createLoadQueue(loader.load, 2);
  const first = queue.request('a'), second = queue.request('a', true);
  assert.equal(first, second);
  await tick(); loader.finish('a');
  assert.equal(await first, 'image:a');
  assert.deepEqual(loader.calls, ['a']);
});

test('a failed cover rejects without stalling the rest', async () => {
  const loader = deferredLoader(), queue = createLoadQueue(loader.load, 1);
  const broken = queue.request('a'), next = queue.request('b');
  await tick(); loader.fail('a');
  await assert.rejects(broken, /404/);
  await tick(); await tick(); loader.finish('b');
  assert.equal(await next, 'image:b');
});

test('only the most recently viewed boxes keep full-resolution faces', () => {
  const changes = [], cache = createDetailCache(2, (id, high) => changes.push(`${id}:${high ? 'high' : 'low'}`));
  cache.touch('a'); cache.touch('b'); cache.touch('a'); cache.touch('c');
  assert.deepEqual(changes, ['a:high', 'b:high', 'c:high', 'b:low']);
  assert.ok(cache.has('a') && cache.has('c') && !cache.has('b'));
});
