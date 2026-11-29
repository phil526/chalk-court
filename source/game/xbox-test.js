// Xbox-like check: Xbox Edge user agent, TV size, a fake controller only (no keyboard, no mouse).
const { chromium } = require('playwright');
(async () => {
  const [,, file] = process.argv;
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox Series X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0' });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(() => {
    localStorage.clear(); localStorage.setItem('chalkcourt.settings', JSON.stringify({ replays: false }));
    const pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0,
      axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    window.__pad = pad;
    navigator.getGamepads = () => [pad, null, null, null];
  });
  const btn = async (i, ms = 120) => { await p.evaluate(i => { const x = window.__pad.buttons[i]; x.pressed = true; x.value = 1; }, i); await p.waitForTimeout(ms); await p.evaluate(i => { const x = window.__pad.buttons[i]; x.pressed = false; x.value = 0; }, i); await p.waitForTimeout(150); };
  const scr = () => p.evaluate(() => window.__cc.screen);
  await p.goto(file);
  await p.waitForFunction(() => window.__cc.screen === 'title');
  await btn(12); await p.waitForTimeout(300);
  await p.screenshot({ path: 'xb-title.png' });
  await btn(0); await p.waitForTimeout(300);
  console.log('after A on title:', await scr());
  // menu: down x4 to OPTIONS
  for (let i = 0; i < 7; i++) await btn(13);
  await btn(0); console.log('options?', await scr());
  await p.screenshot({ path: 'xb-options.png' });
  const size = await p.evaluate(() => document.getElementById('game').style.width);
  console.log('canvas css width (95% default on Xbox):', size);
  await btn(1); console.log('B in options ->', await scr());
  // back to title via browser Back (what Xbox B can do in Edge)
  await p.goBack().catch(() => {}); await p.waitForTimeout(400);
  console.log('after browser back:', await scr(), p.url().slice(-20));
  if ((await scr()) === 'title') await btn(0);
  // exhibition: A, then A through setup NEXT, select pick
  await btn(0); await btn(0); await p.waitForTimeout(200); await btn(0); await p.waitForTimeout(800);
  console.log('should be match:', await scr());
  await p.screenshot({ path: 'xb-select-or-match.png' });
  await p.waitForTimeout(4000);
  await btn(1); await p.waitForTimeout(300);
  console.log('B in match (super/switch, must not pause):', await scr());
  await btn(8); console.log('View in match ->', await scr());
  await btn(9); console.log('Start in pause ->', await scr());
  await p.screenshot({ path: 'xb-match.png' });
  console.log('errors', errs);
  await b.close();
})();
