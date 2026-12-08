const { chromium } = require('playwright');
// End-to-end smoke test: full playthrough on a tablet viewport.
// Run `npm run build && npm run preview` first, then `npm run test:smoke`.
const fs = require('fs');
const out = __dirname + '/../test-results/';
fs.mkdirSync(out, { recursive: true });
const BASE = process.env.LUMINOVA_URL || 'http://localhost:4173/';
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1, hasTouch: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(BASE + '?debug&quality=low');
  await page.waitForTimeout(5000);
  await page.getByRole('button', { name: /Begin/ }).click();
  await page.waitForTimeout(3500);
  const L = () => page.evaluate(() => window.__lum.light());
  for (let i = 0; i < 3; i++) { const p = await L(); await page.mouse.click(p.x, p.y); await page.waitForTimeout(2300); }
  const st = () => page.evaluate(() => window.__lum.game.getState().discovered.join(','));
  // tap-to-select fusion (mobile style): tap A, then tap B
  async function tapFuse(a, b) {
    const pa = await page.evaluate(id => window.__lum.world(id), a);
    await page.mouse.click(pa.x, pa.y); await page.waitForTimeout(300);
    const pb = await page.evaluate(id => window.__lum.world(id), b);
    await page.mouse.click(pb.x, pb.y);
    await page.waitForTimeout(9500);
    console.log(a, '+', b, '=>', await st());
  }
  await tapFuse('aurelia', 'thalassa');
  await tapFuse('thalassa', 'nyxara');
  await tapFuse('aurelia', 'solmaris'); // harmony, nothing new
  // final: two fused worlds -> Luminova
  const pa = await page.evaluate(() => window.__lum.world('solmaris'));
  await page.mouse.click(pa.x, pa.y); await page.waitForTimeout(300);
  const pb = await page.evaluate(() => window.__lum.world('glacielle'));
  await page.mouse.click(pb.x, pb.y);
  await page.waitForTimeout(2300);
  await page.screenshot({ path: out + 'tablet-luminova-birth.png' });
  await page.waitForTimeout(8000);
  await page.screenshot({ path: out + 'tablet-luminova.png' });
  const final = await st();
  console.log('final =>', final);
  if (!final.includes('luminova')) errors.push('Luminova was not born');
  // reload: progress persists
  await page.reload(); await page.waitForTimeout(4000);
  console.log('after reload button:', await page.getByRole('button', { name: /Return/ }).count(), await st());
  // sound toggle
  await page.getByRole('button', { name: /Return/ }).click(); await page.waitForTimeout(3000);
  await page.getByRole('button', { name: /Sound on/ }).click();
  console.log('soundOn', await page.evaluate(() => window.__lum.game.getState().soundOn));
  console.log('errors:', errors.length ? errors : 'none');
  await browser.close();
  if (errors.length) process.exit(1);
})();
