import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

process.env.ROOM_SKIP_LOCAL = '1';
const out = 'work/languages';
await mkdir(out, { recursive: true });
const channel = process.env.PW_CHANNEL || (existsSync(chromium.executablePath()) ? undefined : 'chrome');
const browser = await chromium.launch({ channel });
const server = await preview({ preview: { host: '127.0.0.1', port: 5196 } });
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    locale: 'zh-CN',
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(18000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  const click = selector => page.locator(selector).click();
  const label = selector => page.locator(selector).innerText();
  const key = value => page.keyboard.press(value);
  const select = value => page.locator('#language').selectOption(value);
  const ready = () => page.locator('body[data-phase=room] #menu-toggle').waitFor();
  async function shot(name) {
    await page.waitForTimeout(400);
    await page.screenshot({ path: out + '/' + name + '.jpg', type: 'jpeg', quality: 88 });
    console.log(name);
  }
  await page.goto(server.resolvedUrls.local[0]);
  await ready();
  await page.waitForTimeout(1200);
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(await label('#menu-toggle'), 'Options');
  assert.equal(await page.locator('#collection-shortcuts button').count(), 67);
  await shot('room-en');
  await click('#catalog-toggle');
  assert.equal(await label('#library-title'), 'Library');
  await shot('library-en');
  await page.fill('#collection-search', '绿宝石');
  assert.equal(await label('.collection-title'), 'Pokémon Emerald');
  await click('[data-id=pokemon-emerald]');
  await page.locator('#object-actions .primary:enabled').waitFor();
  await shot('case-en');
  await key('Escape');
  await ready();
  await click('#menu-toggle');
  await shot('options-en');
  const canvas = await page.locator('#scene canvas').elementHandle();
  await select('zh-CN');
  assert.equal(await label('#menu-toggle'), '选项');
  assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN');
  assert.equal(await page.locator('#collection-search').getAttribute('placeholder'), '搜游戏、类型或笔记…');
  assert.ok(await canvas.evaluate(c => c === document.querySelector('#scene canvas')));
  await shot('options-zh');
  await key('Escape');
  await page.reload();
  await ready();
  assert.equal(await page.locator('#language').inputValue(), 'zh-CN');
  await page.waitForTimeout(900);
  await shot('room-zh');
  await click('#catalog-toggle');
  await shot('library-zh');
  await page.fill('#collection-search', 'lantern');
  assert.equal(await label('.collection-title'), '灯火巷');
  await click('[data-id=lantern]');
  await page.locator('#object-actions .primary:enabled').waitFor();
  await shot('case-zh');
  await click('#object-actions .primary');
  await page.locator('body.controlling').waitFor();
  await page.mouse.move(1432,93);
  await click('#menu-toggle');
  await page.locator('body[data-phase=paused]').waitFor();
  const video = await page.locator('#play-pixels canvas').elementHandle();
  await select('en');
  assert.ok(await video.evaluate(c => c === document.querySelector('#play-pixels canvas')));
  assert.equal(await label('#play-name'), 'Lantern Lane');
  assert.equal(await page.locator('#tv-action').textContent(), 'Resume');
  await key('Escape');
  await key('p');
  await page.locator('body.controlling').waitFor();
  await shot('lantern-en');
  await page.reload();
  await page.locator('body[data-phase=parked]').waitFor();
  assert.equal(await page.locator('#language').inputValue(), 'en');
  await page.setViewportSize({ width: 375, height: 812 });
  await shot('phone-en');
  await click('#catalog-toggle');
  await shot('phone-library');
  await click('#library [data-close]');
  await click('#menu-toggle');
  await click('#decorate');
  await shot('phone-setup');
  for (const width of [320, 375, 430]) {
    await page.setViewportSize({ width, height: 780 });
    for (const tab of ['mood', 'decor', 'play']) {
      await click('#tab-' + tab);
      assert.ok(await page.locator('#settings').evaluate(el => el.scrollWidth <= el.clientWidth + 1), tab + ' width ' + width);
      if (width === 320) await shot('phone-' + tab);
    }
  }
  assert.deepEqual(errors, []);
  console.log('English default, Chinese toggle, reload, search, gameplay and phone layout passed.');
} finally {
  await browser.close();
  await server.close();
}
