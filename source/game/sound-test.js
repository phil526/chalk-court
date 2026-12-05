// sound check: recordings decode, tracks switch menu -> match -> frenzy -> results, crowd on in play, no errors
const { chromium } = require('playwright');
(async () => {
  const [,, file] = process.argv;
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const p = await b.newPage({ viewport: { width: 1024, height: 576 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && errs.push(m.text()));
  await p.addInitScript(() => localStorage.setItem('chalkcourt.settings', JSON.stringify({ music: true, minutes: 2, replays: false })));
  await p.goto('file://' + file + '?speed=2');
  await p.waitForFunction(() => window.__cc.screen === 'title');
  const press = async (k, n = 1) => { for (let i = 0; i < n; i++) { await p.keyboard.down(k); await p.waitForTimeout(60); await p.keyboard.up(k); await p.waitForTimeout(90); } };
  const A = () => p.evaluate(() => ({ s: window.__cc.screen, ...window.__cc.audio() }));
  const t0 = Date.now();
  await press('Enter'); console.log('menu', JSON.stringify(await A()));
  await p.waitForFunction(() => { const a = window.__cc.audio(); return a.decoded === a.of; }, null, { timeout: 20000 }).catch(() => console.log('not all decoded'));
  console.log('all decoded after', Date.now() - t0, 'ms', JSON.stringify(await A()));
  await press('Enter'); await press('Enter'); await press('Enter');
  await p.waitForTimeout(2500); console.log('match', JSON.stringify(await A()));
  await p.evaluate(() => { const m = window.__cc.match; m.frenzy[m.ctlTeam[0]] = 10; });
  await p.waitForTimeout(300); console.log('frenzy', JSON.stringify(await A()));
  await press('Escape'); await p.waitForTimeout(300); console.log('pause', JSON.stringify(await A()));
  await press('Escape'); await p.waitForTimeout(300); console.log('resume', JSON.stringify(await A()));
  await p.evaluate(() => { const m = window.__cc.match; m.frenzy = [0, 0]; m.clock = 0.3; m.halfDone = true; });
  await p.waitForFunction(() => window.__cc.screen === 'results' || window.__cc.screen === 'half', null, { timeout: 30000 });
  if (await p.evaluate(() => window.__cc.screen) === 'half') { await press('Enter'); await p.evaluate(() => { window.__cc.match.clock = 0.3; }); await p.waitForFunction(() => window.__cc.screen === 'results', null, { timeout: 30000 }); }
  await p.waitForTimeout(400); console.log('results', JSON.stringify(await A()));
  console.log('errors', errs.slice(0, 6)); await b.close();
})();
