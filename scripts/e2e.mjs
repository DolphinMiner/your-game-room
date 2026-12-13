import { launchBrowser, openPage } from './browser-test.mjs';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { mkdir, stat, readFile, writeFile } from 'node:fs/promises';

// Each flow starts in its own browser context. CI can run them independently.
const flows = { play: mainFlow, library: personalFlow, room: decorFlow, arcade: arcadeFlow, mobile: mobileFlow };
const suite = process.argv[2];
if (suite && !Object.hasOwn(flows, suite)) throw new Error('Unknown test suite: ' + suite);
const out = 'work/e2e';
const rom = 'public/games/apotris/apotris.gba';
const art = 'public/games/apotris/upstream-cover.jpg';
await mkdir(out, { recursive: true });
const browser = await launchBrowser();
// The main suite uses only bundled fixtures, even in a checkout with private ROMs.
process.env.ROOM_SKIP_LOCAL = '1';
const server = await preview({ preview: { host: '127.0.0.1', port: 5192 } });
const url = server.resolvedUrls.local[0];
const results = {
  start: new Date(),
  browser: browser.version(),
  screens: [],
  checks: [],
  errors: [],
  warnings: [],
};
let page, group;
const wait = (ms) => page.waitForTimeout(ms);
const loc = (s) => page.locator(s);
const click = async (s) => {
  if (s.startsWith('#tv-') || s === '#menu-toggle' || s === '#exit-tv-view') {
    const { width } = page.viewportSize();
    await page.mouse.move(width - 10, 92);
    await page.mouse.move(width - 8, 93);
    // Focus keeps the toolbar visible if a software frame lasts longer
    // than its auto-hide timer. The click still has to pass hit testing.
    if (process.env.ROOM_SOFTWARE_GL === '1') await loc(s).focus();
  }
  await loc(s).click();
};
const key = (k) => page.keyboard.press(k);
const text = (s) => loc(s).innerText();
const visible = (s) => loc(s).first().waitFor({ state: 'visible' });
const sequence = (s) => page.waitForFunction((name) => document.body.dataset.sequence === name, s);
const phase = (s) => visible('body[data-phase="' + s + '"]');
const held = async () => {
  await phase('holding');
  await visible('#collection-next:enabled');
};
const choose = (id) => click('#collection-shortcuts [data-id="' + id + '"]');
const modalClose = (id) => click('#' + id + ' [data-close]');
const attr = (k) => loc('body').getAttribute('data-' + k);
async function checkScreen(w, h) {
  const screen = await loc('#play-pixels canvas').boundingBox();
  check(
    '有效画面 ' + w + ' × ' + h,
    screen && Math.abs(screen.width - w) < 1 && Math.abs(screen.height - h) < 1,
  );
}
const primary = '#object-actions .primary';
const check = (label, ok) => {
  assert.ok(ok, label);
  results.checks.push({ group, label });
};
async function snap(title) {
  const id = String(results.screens.length + 1).padStart(2, '0');
  const state = await page.evaluate(() => ({ ...document.body.dataset }));
  await page.screenshot({ type: 'jpeg', quality: 90, path: out + '/' + id + '.jpg' });
  results.screens.push({ id, group, title, ...page.viewportSize(), state });
  console.log(id, title, state.phase, state.game || '');
}
async function fresh(name, touch = false, reduce = false) {
  if (page) await page.context().close();
  group = name;
  page = await openPage(browser, {
    viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: touch,
    isMobile: touch,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    reducedMotion: reduce ? 'reduce' : 'no-preference',
  });
  page.on('pageerror', (error) => results.errors.push(error.stack));
  page.on('console', (msg) => {
    const line = msg.text().slice(0, 280);
    if (msg.type() === 'error') results.errors.push(line);
    if (msg.type() === 'warning' && !results.warnings.includes(line)) results.warnings.push(line);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) results.errors.push(response.status() + ' ' + response.url());
  });
  await page.addInitScript(() => localStorage.setItem('your-game-room:language', 'zh-CN'));
  await page.goto(url);
  await phase('room');
  await wait(1200);
  check(
    '场景可见且通过跨源隔离',
    await page.evaluate(() => crossOriginIsolated && document.querySelector('#fatal').hidden),
  );
}
async function playing(id) {
  await visible('body.controlling[data-phase="playing"][data-game="' + id + '"][data-game-phase="playing"]');
  check(
    '游戏已经接管输入 · ' + (id.startsWith('local-') ? '个人卡带' : id),
    (await text('#tv-action')) === '暂停',
  );
}
async function drag(dx, dy) {
  const x = dx > 0 ? 230 : 1200;
  await page.mouse.move(x, 385);
  await page.mouse.down();
  await page.mouse.move(x + dx, 385 + dy, { steps: 12 });
  await page.mouse.up();
  await wait(750);
}
async function menu(id) {
  await click('#menu-toggle');
  await click('#' + id);
}
async function consolePanel() {
  await key('?');
  await click('[data-object=console]');
  await visible('#object-actions button');
}
async function pressA() {
  await page.keyboard.down('z');
  await wait(150);
  await page.keyboard.up('z');
  await wait(560);
}
async function mainFlow() {
  await fresh('初见与通关');
  await snap('放学以后 · 初次进入');
  await click('#entry-hint');
  check('首次引导只列出七款可直接玩的游戏', (await loc('#collection-shortcuts button').count()) === 7);
  await snap('红标卡带 · 七款即玩');
  await modalClose('library');
  await page.mouse.click(263, 412);
  await held();
  check('点击书架的实体书脊拿起黄昏邮差', (await attr('game')) === 'post');
  await snap('从书架抽出黄昏邮差');
  await key('f');
  await held();
  await click('#object-more');
  await snap('翻到背面并展开说明');
  await key('ArrowLeft');
  await held();
  check('左键切到相邻的灯火巷', (await attr('game')) === 'lantern');
  await click('#favorite');
  await click('#edit-box');
  await loc('#note').fill('第一条街，先开中间那盏灯。');
  await click('#save-case');
  await held();
  check('收藏状态保持', (await loc('#favorite').getAttribute('aria-pressed')) === 'true');
  await key('Escape');
  await phase('room');
  await key('/');
  check('目录有 67 盒', (await loc('#collection-shortcuts button').count()) === 67);
  await click('[data-filter=star]');
  await loc('#collection-search').fill('中间');
  check('用笔记在最爱中找到卡盒', (await loc('#collection-shortcuts button').count()) === 1);
  await snap('在最爱中按笔记检索');
  await key('Enter');
  await held();
  await wait(300);
  await snap('准备插入灯火巷');
  await click(primary);
  await sequence('open');
  await wait(425);
  await snap('开盒 · 说明书和卡带');
  await sequence('lift');
  await wait(205);
  await snap('从内托取出卡带');
  await sequence('slot');
  await wait(100);
  await snap('盒子留在茶几，卡带对准卡槽');
  await phase('booting');
  await wait(735);
  await snap('电视亮起，镜头对正');
  await playing('lantern');
  results.bootTime = await page.evaluate(() => performance.now() / 1000);
  await snap('首关 · 十字灯阵');
  await checkScreen(1200, 900);
  await key('Space');
  await key('v');
  await wait(950);
  check(
    'V 切回 CRT，第二关仍在进行',
    !(await loc('#play-stage').isVisible()) && (await attr('score')) === '500',
  );
  await snap('保留电视机身 · 第二关');
  await click('#tv-mode');
  await key('p');
  await phase('paused');
  await key('p');
  await playing('lantern');
  await key('f');
  await page.waitForFunction(() => !!document.fullscreenElement);
  await page.waitForFunction(() =>
    document.body.classList.contains('hud-idle') &&
    getComputedStyle(document.querySelector('#tv-focus-hint')).opacity === '0',
  );
  check(
    '全屏游玩时控制栏自动淡出',
    await loc('#tv-focus-hint').evaluate((b) => getComputedStyle(b).opacity === '0'),
  );
  await snap('全屏与自动隐藏 · 同一局');
  await page.mouse.move(1439, 400);
  await loc('body.hud-idle').waitFor({ state: 'detached' });
  check('移动鼠标唤回工具栏', !(await loc('body.hud-idle').count()));
  await key('f');
  await page.waitForFunction(() => !document.fullscreenElement);
  check('退出全屏保留大屏和进度', (await attr('score')) === '500' && (await loc('#play-stage').isVisible()));
  for (const k of 'lusrrdsldsusdlsrsdsrs')
    await key({ s: 'Space', l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown' }[k]);
  await visible('body[data-game-phase=won]');
  await wait(320);
  check('只用键盘解完三关，最高分 1380', (await attr('score')) === '1380' && (await attr('best')) === '1380');
  await snap('三条街全部点亮');
  await key('Escape');
  await wait(720);
  await drag(387, 50);
  await snap('右墙出现通关纪念章');
  await menu('journal-open');
  const log = await text('#log-rows');
  check('手记保留通关、分数和笔记', log.includes('通关') && log.includes('1380') && log.includes('第一条街'));
  await snap('打开通关手记');
  await modalClose('logbook');
  await page.reload();
  await phase('parked');
  await wait(1100);
  check(
    '刷新后房间保留卡带，游戏尚未运行',
    (await attr('game')) === 'lantern' && (await attr('game-phase')) === 'idle',
  );
  await snap('再次进入 · 卡带仍在主机');
  await click('#last-played');
  await playing('lantern');
  check('重新开机后分数重置，最高分保留', (await attr('score')) === '0' && (await attr('best')) === '1380');
  await key('Space');
  await click('#tv-action');
  await phase('paused');
  await snap('暂停在第二关');
  group = '换卡与存档';
  const swap = async () => {
    await click('#tv-swap');
    await choose('apotris');
    await click(primary);
    await visible('#confirm');
  };
  await swap();
  await snap('换卡前说明本局会结束');
  await modalClose('confirm');
  await click('#tv-action');
  await playing('lantern');
  check('取消换卡后原局分数未丢失', (await attr('score')) === '500');
  await swap();
  await click('#accept');
  await click('#skip');
  await playing('apotris');
  await wait(1850);
  await checkScreen(1350, 900);
  const enhanced = await loc('#play-pixels canvas').elementHandle();
  check('GBA 默认按有效显示区的物理像素重绘轮廓', await enhanced.evaluate((c) =>
    c.width === 1350 * devicePixelRatio && c.height === 900 * devicePixelRatio && c.closest('#play-stage').dataset.filter === 'clear'));
  await snap('跳过动画，启动 Apotris');
  await key('-');
  check(
    '调游戏音量时保持游玩',
    (await attr('phase')) === 'playing' && (await loc('#gameVolume').inputValue()) === '60',
  );
  await key('m');
  check('快捷键全局静音', (await loc('#sound-toggle').getAttribute('aria-pressed')) === 'true');
  await key('m');
  await click('#menu-toggle');
  await phase('paused');
  await loc('#roomVolume').focus();
  await key('Home');
  check('环境音量归零时游戏音量不变', (await loc('#roomVolume').inputValue()) === '0'
    && (await loc('#gameVolume').inputValue()) === '60');
  await key('End');
  await snap('游戏与环境音量独立控制');
  const selectFilter = (v) => loc('#display-filter').selectOption(v);
  await selectFilter('pixel');
  const video = await loc('#play-pixels canvas').elementHandle();
  await key('Escape');
  await key('p');
  await playing('apotris');
  await key('v');
  await wait(840);
  await snap('Apotris · CRT 电视视角');
  await key('h');
  await wait(320);
  check('电视内按 H 直接开启高清增强，不暂停或重启游戏',
    (await loc('#display-filter').inputValue()) === 'clear' && (await attr('phase')) === 'playing'
      && !(await loc('#play-stage').isVisible()));
  await snap('Apotris · 电视内高清增强');
  await key('v');
  check('从电视回到大屏沿用同一个高清画布', await enhanced.evaluate((c) =>
    c === document.querySelector('#play-pixels canvas')));
  await click('#menu-toggle');
  await selectFilter('pixel');
  await key('Escape');
  await key('p');
  await playing('apotris');
  check(
    '切换到大屏继续使用同一块 240 × 160 模拟器画布',
    await video.evaluate(
      (c) => c === document.querySelector('#play-pixels canvas') && c.width === 240 && c.height === 160,
    ),
  );
  await click('#menu-toggle');
  await selectFilter('clear');
  check(
    '恢复增强复用原输出，只有一个正在运行的模拟器',
    await enhanced.evaluate(
      (c) =>
        c === document.querySelector('#play-pixels canvas') &&
        document.querySelectorAll('iframe[src="/emulator/host.html"]').length === 1,
    ),
  );
  await key('Escape');
  await key('p');
  await playing('apotris');
  await wait(3130);
  await snap('Apotris · 满高无控件');
  for (const [width, height] of [
    [1920, 1080],
    [1366, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction((h) => document.querySelector('#play-pixels canvas')?.height === h * devicePixelRatio, height);
    await checkScreen(height * 1.5, height);
    check('高清画布跟随窗口尺寸 ' + width + ' × ' + height, await enhanced.evaluate((c, h) =>
      c.height === h * devicePixelRatio && c.width === h * 1.5 * devicePixelRatio, height));
    const safe = await page.evaluate(() => {
      const image = document.querySelector('#play-pixels').getBoundingClientRect();
      return ['tv-focus-hint', 'menu-toggle'].every((id) => {
        const rect = document.getElementById(id).getBoundingClientRect();
        return rect.left >= image.right && rect.right <= innerWidth;
      });
    });
    check(width + ' × ' + height + ' 控制栏完整放在游戏画面以外', safe);
  }

  await pressA();
  await pressA();
  await snap('用键盘进入 Apotris 菜单');
  for (let i = 0; i < 3; i++) await pressA();
  await wait(2900);
  // Use standard browser gamepad events through a simulated controller.
  await page.evaluate(() => {
    window.pad = {
      index: 0,
      mapping: 'standard',
      connected: true,
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.pad] });
  });
  const padButton = async (index) => {
    // The room samples the gamepad once per animation frame. Wait until it
    // can observe both edges even if the runner takes over 150 ms per frame.
    for (const pressed of [true, false]) {
      await page.evaluate(([i, value]) => {
        window.pad.buttons[i].pressed = value;
        return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }, [index, pressed]);
      await wait(pressed ? 155 : 350);
    }
  };
  await wait(150);
  await padButton(14);
  await padButton(12);
  await padButton(15);
  await padButton(12);
  await snap('Apotris · 实际对局与模拟手柄输入');
  await click('#tv-full');
  await page.waitForFunction(() => !!document.fullscreenElement);
  await key('Escape');
  await page.waitForFunction(() => !document.fullscreenElement);
  check(
    '全屏中按一次 Esc 保持游戏和大屏',
    (await attr('phase')) === 'playing' && (await loc('#play-stage').isVisible()),
  );
  await padButton(3);
  check('模拟手柄 Y 切换到电视', !(await loc('#play-stage').isVisible()));
  await padButton(3);
  await checkScreen(1350, 900);
  await page.evaluate(() => (window.pad.connected = false));
  await phase('paused');
  check('使用过的模拟手柄断开时自动暂停', await loc('#paused-label').isVisible());
  await snap('手柄断开保护进度');
  await key('p');
  await playing('apotris');
  await key('p');
  await phase('paused');
  await menu('console-open');
  await snap('主机详情展示存档提示');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    loc('#object-actions').getByText('导出存档').click(),
  ]);
  const bytes = (await stat(await download.path())).size;
  results.saveBytes = bytes;
  check('导出的 apotris.sav 非空', bytes > 0 && download.suggestedFilename() === 'apotris.sav');
  const buffer = await readFile(await download.path());
  const upload = (data) =>
    loc('#battery-file').setInputFiles({
      name: 'apotris.sav',
      buffer: data,
      mimeType: 'application/octet-stream',
    });
  await upload(Buffer.alloc(128));
  check(
    '拒绝长度错误的 .sav 并保持暂停',
    (await text('#object-detail')).includes('大小异常') && (await attr('phase')) === 'paused',
  );
  await upload(buffer);
  await visible('#confirm');
  await snap('导入前核对卡带和自动备份');
  await modalClose('confirm');
  await phase('paused');
  check('取消替换继续保留暂停的游戏', await loc('#play-stage').isVisible());
  await menu('console-open');
  await upload(buffer);
  await click('#accept');
  await playing('apotris');
  await wait(1250);
  check(
    '导入后持续运行且只有一个模拟器',
    (await attr('game-phase')) === 'playing' &&
      (await loc('iframe[src="/emulator/host.html"]').count()) === 1,
  );
  await page.reload();
  await phase('parked');
  await click('#last-played');
  await playing('apotris');
  await wait(1900);
  check(
    '刷新后保留游戏与环境音量',
    (await loc('.mixer input').evaluateAll((a) => a.map((i) => i.value))).join() === '60,100',
  );
  await key('p');
  await menu('console-open');
  check('导入前的备份可跨刷新恢复', await loc('#object-actions button:has-text("还原上次存档")').isVisible());
  await snap('重进后可还原上一份存档');
  await loc('#object-actions').getByText('还原上次存档').click();
  await click('#accept');
  await playing('apotris');
  await wait(1850);
  await pressA();
  check(
    '还原后可继续输入，旧核心已释放',
    (await attr('game-phase')) === 'playing' &&
      (await loc('iframe[src="/emulator/host.html"]').count()) === 1,
  );
  await snap('还原存档后重新进入游戏');
  await key('Escape');
  await phase('paused');
  await wait(700);
  await consolePanel();
  const [restored] = await Promise.all([
    page.waitForEvent('download'),
    loc('#object-actions').getByText('导出存档').click(),
  ]);
  check('还原后再次导出，内容与原始存档逐字节一致', buffer.equals(await readFile(await restored.path())));
  await loc('#object-actions').getByText('取出卡带').click();
  await click('#accept');
  await phase('room');
  check('退卡后继续按钮隐藏', !(await loc('#last-played').isVisible()));
  check('退卡释放模拟器文档', !(await loc('iframe').count()));
  await snap('取出卡带后回到房间');
}
async function personalFlow() {
  await fresh('个人游戏库', false, true);
  await key('/');
  await choose('pokemon-ruby');
  await held();
  const [fileDialog] = await Promise.all([page.waitForEvent('filechooser'), click(primary)]);
  await fileDialog.setFiles(rom);
  await visible('#object-availability:has-text("AXV")');
  check('拒绝装入不匹配的卡盒', !(await text(primary)).includes('插入主机'));
  await snap('原有卡盒核对游戏代码');
  await key('Escape');
  await phase('room');
  await key('/');
  const upload = async (file) => {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), click('#add-box')]);
    await chooser.setFiles(file);
    await visible('#add-box:enabled');
  };
  await upload({ name: 'empty.gba', mimeType: 'application/octet-stream', buffer: Buffer.alloc(12) });
  check('损坏文件给出中文反馈', (await text('#import-notice')).includes('不完整'));
  check(
    '重新打开目录时回到首行',
    await loc('#collection-shortcuts').evaluate((list) => list.scrollTop === 0),
  );
  await snap('拒绝不完整文件');
  await upload(rom);
  await visible('#editor[open]');
  await snap('上架前预览自动绘制的封面');
  await modalClose('editor');
  check('取消上架不写入目录', !(await loc('[data-id^="local-"]').count()));
  await upload(rom);
  await click('[data-side="back"]');
  await loc('#note').fill('第一盒游戏');
  await snap('自动生成封底和收藏笔记');
  await click('[data-side="label"]');
  await snap('卡带贴纸与外盒配色一致');
  await click('#save-case');
  await visible('#shelf-bar');
  await wait(580);
  await snap('确认后镜头自动对准实体卡架');
  await key('/');
  await visible('[data-id^="local-"]');
  const id = await loc('[data-id^="local-"]').getAttribute('data-id');
  await upload(rom);
  check(
    '同一文件重复导入只有一盒',
    (await text('#import-notice')).includes('已经有') && (await loc('[data-id^="local-"]').count()) === 1,
  );
  await snap('成功入库并识别重复导入');
  await choose(id);
  await held();
  await snap('自动生成个人卡盒');
  await click('#favorite');
  await click('#edit-box');
  await loc('#custom-title').fill('暑假的方块');
  await loc('#note').fill('七月十五，先试试马拉松。');
  await loc('#custom-cover').setInputFiles(art);
  await visible('#front-state:has-text("自选图片")');
  await wait(160);
  await snap('改名、换封面和写笔记');
  await loc('#custom-back').setInputFiles(art);
  await visible('#back-state:has-text("自选图片")');
  await click('#reset-back');
  check('移除自选封底后回到笔记', (await text('#back-state')) === '收藏笔记');
  await click('#save-case');
  await visible('#object-title:has-text("暑假的方块")');
  await wait(350);
  await snap('新封面显示在手中');
  await page.reload();
  await phase('room');
  await wait(1100);
  await click('#shelf-open');
  await wait(550);
  await snap('个人卡盒出现在右侧架上');
  await click('#catalog-toggle');
  await click('[data-filter=mine]');
  check(
    '刷新后名称、收藏均保留',
    (await text('#collection-shortcuts')).includes('★  暑假的方块') ||
      (await text('#collection-shortcuts')).includes('★ 暑假的方块'),
  );
  await choose(id);
  await held();
  await click('#object-more');
  await wait(300);
  check('刷新后卡盒笔记保留', (await text('#object-detail')).includes('七月十五'));
  await snap('重进后核对详情和笔记');
  await click(primary);
  await playing(id);
  await wait(1700);
  await snap('从浏览器本地文件启动');
  await key('Escape');
  await phase('paused');
  await wait(250);
  await consolePanel();
  await loc('#object-actions').getByText('取出卡带').click();
  await click('#accept');
  await phase('room');
  await key('/');
  await choose(id);
  await held();
  await click('#object-more');
  await loc('#object-actions').getByText('移除本地游戏文件').click();
  await snap('移除前说明保留的内容');
  await click('#accept');
  await phase('room');
  await wait(250);
  await page.reload();
  await phase('room');
  await wait(650);
  await key('/');
  await click('[data-filter=mine]');
  check('移除后刷新仍为空', (await loc('#collection-shortcuts button').count()) === 0);
  await snap('我的卡带回到空状态');
}
async function decorFlow() {
  await fresh('房间与杂志', false, true);
  await drag(-381, 0);
  await snap('黄昏窗外的街景');
  await menu('window-seat');
  await wait(700);
  await snap('落地窗前的黄昏');
  await page.mouse.click(720, 450);
  await visible('#setup-mood');
  check('点窗玻璃直接聚焦当前天气', await loc('#pref-weather [aria-pressed=true]:focus').count() === 1);
  await click('#pref-weather [value=snow]');
  await modalClose('settings');
  await wait(400);
  await snap('雪落窗外');
  await click('#seat-exit');
  await wait(480);
  check('窗边返回后不遮挡房间', !(await loc('#seat-exit').isVisible()));
  await menu('window-seat');
  await wait(580);
  check(
    '窗边视角已退出选项并保持房间交互',
    !(await loc('#room-menu').isVisible()) && (await attr('phase')) === 'room',
  );
  await menu('decorate');
  check('布置房间默认仅显示氛围选项', (await loc('#preferences [data-key]:visible').count()) === 6
    && !(await loc('#poster-upload').isVisible()) && (await loc('#tab-mood').getAttribute('aria-selected')) === 'true');
  await click('#pref-weather [value=clear]');
  await loc('#tab-mood').focus();
  await key('ArrowLeft');
  check('方向键可循环切换到游玩页', await loc('#tab-play[aria-selected=true]:focus').count() === 1);
  await loc('#pref-quality select').selectOption('low');
  await modalClose('settings');
  await wait(450);
  await snap('流畅画质 · 窗边书桌');
  await menu('decorate');
  await click('#pref-time [value=night]');
  await click('#pref-weather [value=rain]');
  await loc('#pref-lamp select').selectOption('dim');
  await snap('氛围 · 夜雨与微光');
  await click('#tab-play');
  await loc('#pref-quality select').selectOption('high');
  await loc('#pref-filter select').selectOption('lines');
  await loc('#pref-pad select').selectOption('swap');
  await loc('#pref-display select').selectOption('tv');
  await snap('游玩 · 电视、滤镜、手柄和画质');
  await click('#tab-decor');
  await click('#pref-shell [value=sage]');
  await click('#pref-rug [value=blue]');
  check('未换海报时隐藏还原操作', !(await loc('#poster-reset').isVisible()));
  await loc('#poster-file').setInputFiles(art);
  await visible('#poster-status:has-text("已换")');
  await wait(500);
  await snap('陈设 · 配色和自定义海报');
  await modalClose('settings');
  await wait(450);
  await snap('夜雨中的窗户');
  await page.reload();
  await phase('room');
  await wait(1100);
  await snap('重进后保留海报、地毯和主机配色');
  await menu('decorate');
  check(
    '房间、视角、显示效果、手柄和画质共九项设置持久化',
    (await loc('#preferences [aria-pressed=true], #preferences select').evaluateAll((nodes) => nodes.map((b) => b.value))).join(
      ',',
    ) === 'night,rain,dim,sage,blue,tv,lines,swap,high',
  );
  // High quality and its persistence have been verified. Return the CPU
  // runner to its usual profile before exercising the magazine and player.
  if (process.env.ROOM_SOFTWARE_GL === '1') {
    await click('#tab-play');
    await loc('#pref-quality select').selectOption('low');
  }
  await click('#tab-decor');
  await click('#poster-reset');
  await visible('#poster-status:has-text("已还原")');
  await modalClose('settings');
  await menu('issue-open');
  const articles = new Set();
  for (let n = 0; n < 7; n++) {
    articles.add(await text('#article h3'));
    await click('#next-page');
  }
  check('杂志可循环翻阅 7 个独立攻略', articles.size === 7 && (await text('#article')).includes('灯火巷'));
  await click('#next-page');
  await snap('从杂志找到黄昏邮差');
  await click('#issue-pick');
  await held();
  await click(primary);
  await playing('post');
  await wait(600);
  check('按上次偏好开机进入 CRT', !(await loc('#play-stage').isVisible()));
  await key('v');
  check(
    '扫描线滤镜生效',
    await loc('#play-stage').evaluate(
      (s) =>
        s.dataset.filter === 'lines' &&
        getComputedStyle(s.querySelector('#play-pixels'), ':after').content !== 'none',
    ),
  );
  await snap('黄昏邮差 · 投递挑战');
  await key('r');
  // Delivery cooldown advances with game frames. Keep playing until three
  // misses are recorded, even if a slow runner lands a delivery in between.
  for (let attempt = 0; attempt < 16 && (await attr('game-phase')) === 'playing'; attempt++) {
    await key('Space');
    if ((await attr('game-phase')) === 'over') break;
    await page.evaluate(() => new Promise(resolve => {
      let frames = 0;
      function tick() {
        if (++frames >= 11) resolve();
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }));
    await wait(260);
  }
  await visible('[data-game-phase=over]');
  await click('#tv-action');
  await playing('post');
  check('三次失误后可重新开始', (await attr('score')) === '0');
  await key('Escape');
  await phase('paused');
  await wait(200);
  await click('#last-played');
  await playing('post');
  await click('#tv-swap');
  await choose('blindjump');
  await click(primary);
  await click('#accept');
  await playing('blindjump');
  await wait(5700);
  await page.keyboard.press('ArrowDown', { delay: 95 });
  await wait(350);
  await snap('换入 BlindJump，选择中文');
  await pressA();
  await wait(3750);
  await snap('BlindJump 中文标题画面');
}
async function arcadeFlow() {
  await fresh('原有游戏回归', false, true);
  await key('/');
  await choose('breaker');
  await held();
  await click(primary);
  await playing('breaker');
  await key('Space');
  await page.waitForFunction(() => Number(document.body.dataset.score) > 0);
  check('霓虹弹球发球后击中砖块', Number(await attr('score')) > 0);
  await snap('霓虹弹球 · 发球得分');
  for (const id of ['invaders', 'snake']) {
    await click('#tv-swap');
    await choose(id);
    await click(primary);
    await click('#accept');
    await playing(id);
    if (id === 'invaders') {
      // Firing advances on animation frames. A fixed key hold can end
      // before the first hit on software-rendered browsers.
      await page.keyboard.down('Space');
      try {
        await page.waitForFunction(() => Number(document.body.dataset.score) > 0);
      } finally {
        await page.keyboard.up('Space');
      }
      check('星际信号连续发射得分', Number(await attr('score')) > 0);
      await snap('星际信号 · 连续发射');
    } else {
      await page.waitForFunction(() => Number(document.body.dataset.score) >= 100);
      await key('ArrowUp');
      // A software screenshot can outlast the remaining trip to the wall.
      // Pause before capturing, then verify the on-screen control resumes.
      await wait(200);
      await key('p');
      await phase('paused');
      check('贪吃蛇收到方向键并可暂停', Number(await attr('score')) >= 100);
      await snap('贪吃蛇 · 拿到果实后暂停');
      await click('#tv-action');
      await playing('snake');
      await snap('贪吃蛇 · 继续游玩');
    }
  }
}
async function mobileFlow() {
  await fresh('触屏与旋转', true);
  const tap = (s) => loc(s).tap();
  const inspect = async (width, height) => {
    await page.setViewportSize({ width, height });
    await wait(540);
    const boxes = await loc('#touch-controls button:visible,#tv-focus-hint button:visible').evaluateAll(
      (btns) =>
        btns.map((b) => {
          const { x, y, width, height } = b.getBoundingClientRect();
          return { x, y, width, height };
        }),
    );
    const screen = await loc('#play-pixels canvas').boundingBox();
    const expectedWidth = Math.min(
      width > height ? width - (width <= 780 ? 220 : 312) : width,
      1.5 * (width > height ? height : height - 245),
    );
    await checkScreen(expectedWidth, Math.round(expectedWidth / 1.5));
    check(
      width + ' × ' + height + ' 手柄与导航不遮挡游戏或彼此，热区至少 44 像素',
      boxes.length === ((await loc('#tv-full').isVisible()) ? 15 : 14) &&
        boxes.every(
          (b) =>
            b.x + b.width <= screen.x ||
            b.x >= screen.x + screen.width ||
            b.y + b.height <= screen.y ||
            b.y >= screen.y + screen.height,
        ) &&
        boxes.every(
          (b, i) =>
            b.x >= 0 &&
            b.y >= 0 &&
            b.x + b.width <= width &&
            b.y + b.height <= height &&
            b.width >= 44 &&
            b.height >= 44 &&
            boxes
              .slice(0, i)
              .every(
                (a) =>
                  a.x + a.width <= b.x ||
                  b.x + b.width <= a.x ||
                  a.y + a.height <= b.y ||
                  b.y + b.height <= a.y,
              ),
        ),
    );
  };
  await snap('竖屏入口 · 390 × 844');
  await page.touchscreen.tap(250, 402);
  await wait(800);
  check(
    '点击空电视可直接挑卡',
    (await text('#tv-action')) === '去挑卡带' && (await loc('#tv-action').isVisible()),
  );
  await snap('空电视也能直接去挑卡带');
  await tap('#tv-action');
  await snap('手机上的即玩目录');
  await tap('[data-id=apotris]');
  await held();
  await wait(300);
  await snap('竖屏检视 · 操作卡在封面下方');
  await tap(primary);
  await tap('#skip');
  await playing('apotris');
  await wait(2050);
  await inspect(390, 844);
  await snap('竖屏启动 · 390 × 844');
  const fire = loc('#touch-controls .fire');
  await fire.tap();
  await wait(600);
  await inspect(320, 568);
  await snap('小屏手柄与电视 · 320 × 568');
  await inspect(844, 390);
  await snap('横屏双手操作 · 844 × 390');
  await tap('#tv-action');
  await phase('paused');
  check('触屏暂停后手柄隐藏', !(await fire.isVisible()));
  await tap('#tv-action');
  await playing('apotris');
  await inspect(568, 320);
  await snap('小屏横向布局 · 568 × 320');
  await tap('#exit-tv-view');
  await phase('paused');
  await wait(750);
  await snap('横屏返回房间，保留继续入口');
}
try {
  for (const flow of suite ? [flows[suite]] : Object.values(flows)) await flow();
  assert.deepEqual(results.errors, []);
  results.passed = true;
} catch (e) {
  if (page) {
    console.error((await text('body')).slice(0, 400));
    await page.screenshot({ path: out + '/failure.jpg' });
  }
  results.failure = e.message;
  throw e;
} finally {
  results.end = new Date();
  await writeFile(out + '/results.json', JSON.stringify(results, null, 2));
  console.log(results.checks.length, 'checks', results.errors);
  await browser.close();
  server.httpServer.closeAllConnections();
  server.httpServer.close();
}
