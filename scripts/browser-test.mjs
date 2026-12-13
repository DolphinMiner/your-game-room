import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const software = process.env.ROOM_SOFTWARE_GL === '1';

export function launchBrowser() {
  const channel = process.env.PW_CHANNEL || (existsSync(chromium.executablePath()) ? undefined : 'chrome');
  return chromium.launch({ channel, args: software ? ['--use-angle=swiftshader'] : [] });
}

export async function openPage(browser, options) {
  // The hosted runner has no hardware GPU. Keep the full CSS viewport and
  // actual WebGL scene but reduce the physical pixel budget for software GL.
  const page = await browser.newPage({ ...options, deviceScaleFactor: software ? 0.5 : 1 });
  if (software) {
    await page.addInitScript(() => {
      if (window !== window.top) return;
      const key = 'your-game-room:journal:1';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ settings: { quality: 'low' } }));
    });
  }
  page.setDefaultTimeout(software ? 180000 : 18000);
  if (software) page.setDefaultNavigationTimeout(300000);
  page.on('pageerror', error => console.error(error.message));
  return page;
}
