// iPad touch check: floating stick speed, edge turbo, gestures, hold-steal, tap-to-pass, layout editor.
const { chromium, devices } = require('playwright');
(async () => {
  const [,, file, out] = process.argv;
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPad (gen 7) landscape'] });
  const q = await ctx.newPage(); const errs = []; q.on('pageerror', e => errs.push(e.message)); q.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await q.addInitScript(() => localStorage.setItem('chalkcourt.settings', JSON.stringify({ music: false, minutes: 3, replays: false })));
  await q.goto('file://' + file + (file.includes('?') ? '&' : '?') + 'speed=1');
  await q.waitForFunction(() => window.__cc.screen === 'title');
  const cdp = await ctx.newCDPSession(q);
  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
  const box = await q.locator('#game').boundingBox();
  const at = async (x, y) => { await q.touchscreen.tap(box.x + box.width * x / 512, box.y + box.height * y / 288); await q.waitForTimeout(350); };
  const scr = () => q.evaluate(() => window.__cc.screen);
  const vw = q.viewportSize(); console.log('viewport', vw);
  await at(256, 200); await at(256, 104); await at(256, 252); await at(98, 130); await at(98, 130);
  console.log('screen', await scr());
  await q.waitForFunction(() => window.__cc.match && window.__cc.match.phase === 'play', null, { timeout: 15000 });
  const sp = () => q.evaluate(() => { const h = window.__cc.match.human; return { v: Math.round(Math.hypot(h.vx, h.vy)), turbo: h.turboOn, ball: window.__cc.match.ball.holder === h }; });
  // light push: 22px from where the thumb landed
  const X = 150, Y = vw.height - 150;
  await T('touchStart', [[X, Y, 1]]); await q.waitForTimeout(50);
  await T('touchMove', [[X + 22, Y, 1]]); await q.waitForTimeout(450);
  console.log('light push (22px):', await sp());
  await q.screenshot({ path: out + '-stick.png' });
  await T('touchMove', [[X + 60, Y, 1]]); await q.waitForTimeout(450);
  console.log('push to edge:', await sp());
  await q.screenshot({ path: out + '-turbo.png' });
  await T('touchEnd', []); await q.waitForTimeout(200);
  // flick up in the open area on the right (above the buttons)
  const log = []; await q.exposeFunction('lg', e => log.push(e));
  await q.evaluate(() => { const m = window.__cc.match; for (const k of ['doShoot', 'doPass', 'doDunk', 'startAct']) { const o = m[k].bind(m); m[k] = (p, ...a) => { if (p === m.human) window.lg(k + (k === 'startAct' ? ':' + a[0] : '')); return o(p, ...a); }; } });
  const RX = vw.width * 0.62, RY = vw.height * 0.35;
  await T('touchStart', [[RX, RY, 2]]); await q.waitForTimeout(30); await T('touchMove', [[RX, RY - 25, 2]]); await q.waitForTimeout(30); await T('touchMove', [[RX, RY - 60, 2]]); await q.waitForTimeout(30); await T('touchEnd', []);
  await q.waitForTimeout(600); console.log('after flick:', log.join(','));
  log.length = 0;
  // press near (not on) the PASS button: should still count
  const pb = await q.locator('[data-btn="a"]').boundingBox();
  await T('touchStart', [[pb.x - pb.width * 0.25, pb.y + pb.height / 2, 3]]); await q.waitForTimeout(1300);
  console.log('held near PASS 1.3s:', log.join(','), (await sp()));
  await T('touchEnd', []); await q.waitForTimeout(300);
  console.log('hold-steal state: defending?', await q.evaluate(() => window.__cc.match.defending(window.__cc.match.human)));
  // tap a teammate
  log.length = 0;
  const tm = await q.evaluate(() => { const m = window.__cc.match; const h = m.human; const mate = m.teamOf(h.team).find(p => p !== h); return { id: mate.def.id, x: mate.x, y: mate.y }; });
  const cam = await q.evaluate(() => null);
  console.log('teammate', tm.id);
  // layout editor
  await T('touchStart', [[vw.width - 30, 30, 5]]); await T('touchEnd', []); await q.waitForTimeout(400);
  console.log('pause?', await scr());
  await at(256, 178); await q.waitForTimeout(400); console.log('quit ->', await scr());
  const key = async k => { await q.keyboard.down(k); await q.waitForTimeout(80); await q.keyboard.up(k); await q.waitForTimeout(150); };
  for (let i = 0; i < 7; i++) await key('ArrowDown'); await key('Enter'); console.log('options ->', await scr());
  await q.screenshot({ path: out + '-options.png' });
  for (let i = 0; i < 9; i++) await key('ArrowDown'); await key('Enter'); console.log('touch edit ->', await scr());
  const sb = await q.locator('[data-btn="b"]').boundingBox();
  await T('touchStart', [[sb.x + sb.width / 2, sb.y + sb.height / 2, 6]]); await T('touchMove', [[sb.x - 100, sb.y - 80, 6]]); await T('touchMove', [[sb.x - 150, sb.y - 120, 6]]); await T('touchEnd', []);
  await at(256, 116); await at(256, 116);   // BIGGER x2
  await q.screenshot({ path: out + '-edit.png' });
  await at(256, 150); console.log('done ->', await scr(), await q.evaluate(() => localStorage.getItem('chalkcourt.touch')));
  console.log('errors', errs.slice(0, 4));
  await b.close();
})();
