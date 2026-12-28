import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { isAllowedPreviewFile } from './preview.mjs';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.data': 'application/octet-stream'
};

async function checkRemoteUrl(baseUrl) {
  const expected = readFileSync(new URL('../version.js', import.meta.url), 'utf8').match(/RELEASE\s*=\s*'([^']+)'/)?.[1] || '';
  const target = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
  const [home, ver, offline] = await Promise.all([
    fetch(target),
    fetch(target + 'version.js'),
    fetch(target + 'offline.html')
  ]);
  const issues = [];
  if (!home.ok) issues.push(`index HTTP ${home.status}`);
  if (!ver.ok) issues.push(`version.js HTTP ${ver.status}`);
  if (!offline.ok) issues.push(`offline.html HTTP ${offline.status}`);
  const verText = ver.ok ? await ver.text() : '';
  if (expected && !verText.includes(expected)) issues.push(`version mismatch: expected ${expected}`);
  if (issues.length) {
    console.error('FAIL pages-smoke:', issues.join('; '));
    process.exit(1);
  }
  console.log(`PASS pages-smoke: ${target} (${expected || 'ok'}, index/version/offline 200)`);
}

async function runBrowserSmoke() {
  let playwright;
  try {
    playwright = await import('playwright');
  } catch {
    console.error('FAIL smoke: playwright not installed. Run inside GitHub Actions or install playwright.');
    process.exit(1);
  }

  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = path === '/' ? 'index.html' : path.slice(1);
    if (isAllowedPreviewFile(file)) {
      try {
        const data = await readFile(new URL('../' + file, import.meta.url));
        res.writeHead(200, { 'Content-Type': types[extname(file)] || 'text/plain; charset=utf-8' });
        res.end(data);
        return;
      } catch { /* fallthrough 404 */ }
    }
    res.writeHead(404).end();
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}/`;
  const browser = await playwright.chromium.launch(process.env.PLAYWRIGHT_CHANNEL === 'chrome' ? {channel:'chrome'} : {});
  const failures = [];
  const viewports = [
    { name: 'desktop', width: 1280, height: 800 },
    { name: 'mobile', width: 390, height: 844 }
  ];

  try {
    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, acceptDownloads:false });
      const cdp = await page.context().newCDPSession(page);
      for (const domain of ['Page', 'Browser']) await cdp.send(domain + '.setDownloadBehavior', {behavior:'deny'});
      page.on('console', msg => { if (msg.type() === 'error') failures.push(`[${vp.name}] console.error: ${msg.text()}`); });
      page.on('pageerror', err => failures.push(`[${vp.name}] pageerror: ${err.message}`));
      page.on('response', res => { if (res.status() >= 400) failures.push(`[${vp.name}] HTTP ${res.status()}: ${res.url()}`); });
      await page.goto(url, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      if (overflow) failures.push(`[${vp.name}] horizontal overflow detected`);
      const visible = await page.evaluate(() => {
        const ids = ['drawBtn', 'shareBtn', 'help', 'version'];
        return ids.every(id => {
          const r = document.getElementById(id)?.getBoundingClientRect();
          return r && r.width > 0 && r.height > 0;
        });
      });
      if (!visible) failures.push(`[${vp.name}] primary controls not visible`);
      if (vp.name === 'desktop') {
        await page.evaluate(() => {
          document.getElementById('prefMode').value = 'instant';
          document.getElementById('prefMode').dispatchEvent(new Event('change'));
        });
        await page.click('#loadSampleBtn');
        await page.waitForFunction(() => document.getElementById('boxStatusText').textContent.includes('12 / 12'));
        await page.click('#drawBtn');
        await page.waitForFunction(() => document.getElementById('boxStatusText').textContent.includes('11 / 12'));
        const status = await page.textContent('#boxStatusText');
        if (!status?.includes('11 / 12')) failures.push(`[desktop] expected 11 / 12 after draw, got: ${status}`);
        await page.reload({ waitUntil: 'networkidle' });
        const afterReload = await page.textContent('#boxStatusText');
        if (!afterReload?.includes('11 / 12')) failures.push(`[desktop] state did not persist after reload: ${afterReload}`);
        await page.keyboard.press('?');
        const helpOpen = await page.evaluate(() => document.getElementById('helpDialog')?.open === true);
        if (!helpOpen) failures.push('[desktop] ? shortcut did not open help dialog');
        await page.keyboard.press('Escape');
        await page.evaluate(() => localStorage.setItem('stage-draw.state.v1', '{broken-json'));
        await page.reload({ waitUntil: 'networkidle' });
        const recovered = await page.textContent('#boxStatusText');
        if (!recovered?.includes('0 / 0')) failures.push(`[desktop] corrupt JSON did not degrade safely: ${recovered}`);
        const offline = new URL('../offline.html', import.meta.url);
        await page.goto(offline.href);
        if (page.url() !== offline.href) throw Error('Offline file was not opened');
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.click('#loadSampleBtn');
        await page.waitForSelector('#cardReady');
        await page.click('#drawBtn');
        await page.waitForSelector('.winner-single');
        const result = await page.textContent('.winner-single');
        await page.reload();
        if (!result || await page.textContent('.winner-single') !== result) failures.push('offline draw lost');
      }
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (failures.length) {
    console.error(`FAIL smoke (${failures.length} issues):\n` + failures.join('\n'));
    process.exit(1);
  }
  console.log('PASS smoke: desktop(1280x800) + mobile(390x844), core draw/reload/shortcut/recovery/offline, 0 errors/overflow');
}

const urlFlag = process.argv.indexOf('--url');
if (urlFlag !== -1 && process.argv[urlFlag + 1]) {
  await checkRemoteUrl(process.argv[urlFlag + 1]);
} else {
  await runBrowserSmoke();
}
