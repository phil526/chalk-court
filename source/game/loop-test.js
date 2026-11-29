// walk the round-2 screens: shop, daily, King of the Court, rivals, replays, highlights
const { chromium } = require('playwright');
(async () => {
  const [,, file, out] = process.argv;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1024, height: 576 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('chalkcourt.settings', JSON.stringify({ music: false })); localStorage.setItem('chalkcourt.progress', JSON.stringify({ coins: 1000, xp: { pip: 500 } })); } });
  await p.goto('file://' + file + '?speed=2');
  await p.waitForFunction(() => window.__cc.screen === 'title');
  const press = async (k, n = 1) => { for (let i = 0; i < n; i++) { await p.keyboard.down(k); await p.waitForTimeout(60); await p.keyboard.up(k); await p.waitForTimeout(90); } };
  const shot = async n => { await p.waitForTimeout(200); await p.screenshot({ path: `${out}-${n}.png` }); };
  const scr = () => p.evaluate(() => window.__cc.screen);
  const ev = f => p.evaluate(f);
  await press('Enter'); await shot('menu');
  // shop
  await press('ArrowDown', 5); await press('Enter'); console.log('shop?', await scr()); await shot('shop');
  await press('ArrowDown', 7); await press('Enter'); // fire trail
  await press('ArrowDown', 4); await press('Enter'); // fireworks
  await press('ArrowDown', 2); await press('Enter'); await shot('shop-bought'); // sunset (scrolled)
  console.log('owned', JSON.stringify(await ev(() => [window.__cc.prog.owned, window.__cc.prog.coins, window.__cc.prog.equip])));
  await press('Escape'); console.log('back to', await scr(), await ev(() => 0));
  // daily
  await press('ArrowUp', 2); await press('Enter'); console.log('daily?', await scr()); await shot('daily');
  await press('Enter'); console.log('daily match', await scr()); await p.waitForTimeout(1000); await shot('daily-intro');
  console.log('daily settings', JSON.stringify(await ev(() => { const s = window.__cc.match.s; return { twist: s.twist, names: s.names, tricks: s.tricks, stage: s.stage, lv: s.levels, lt: s.levelTeams, trail: s.trail, celeb: s.celeb }; })));
  await p.waitForTimeout(9000); await shot('daily-play');
  // fake a big highlight to test instant replay
  await ev(() => window.__cc.match.hl.push({ value: 5, caption: 'TEST BIG PLAY', colour: '#ff98b4' }));
  await p.waitForFunction(() => window.__cc.screen === 'replay', null, { timeout: 5000 }).catch(() => console.log('no instant replay'));
  await p.waitForTimeout(600); await shot('replay'); console.log('replay screen', await scr());
  await p.waitForFunction(() => window.__cc.screen === 'match', null, { timeout: 15000 }).catch(() => console.log('replay stuck'));
  console.log('after replay', await scr());
  await ev(() => { const m = window.__cc.match; m.score[m.s.team] = m.score[1 - m.s.team] + 6; m.clock = 0.5; });
  await p.waitForFunction(() => window.__cc.screen === 'results', null, { timeout: 30000 }).catch(() => console.log('no results'));
  await shot('daily-results');
  console.log('daily prog', JSON.stringify(await ev(() => [window.__cc.prog.daily, window.__cc.prog.coins, window.__cc.prog.xp])));
  // highlights from results
  await press('ArrowRight'); await press('Enter'); console.log('hl?', await scr()); await p.waitForTimeout(500); await shot('highlights');
  await press('Escape'); console.log('after hl', await scr());
  await press('ArrowLeft'); await press('Enter'); console.log('continue to', await scr());
  await press('Escape'); console.log('menu?', await scr());
  // King of the Court
  await press('ArrowUp'); await press('Enter'); console.log('kotc?', await scr()); await shot('kotc');
  await press('Enter'); console.log('select?', await scr()); await press('Enter'); console.log('kotc match', await scr());
  await p.waitForTimeout(800); await shot('kotc-intro');
  console.log('kotc settings', JSON.stringify(await ev(() => { const s = window.__cc.match.s; return { target: s.target, names: s.names, diff: s.diff }; })));
  await ev(() => { const m = window.__cc.match; m.score[m.s.team] = 10; });
  await p.waitForTimeout(500);
  await ev(() => { const m = window.__cc.match; m.clock = 0.4; });
  await p.waitForFunction(() => window.__cc.screen === 'results', null, { timeout: 30000 }).catch(() => console.log('no kotc results'));
  await shot('kotc-results');
  console.log('kotc prog', JSON.stringify(await ev(() => window.__cc.prog.kotc)));
  await press('Enter'); console.log('kotc after', await scr()); await shot('kotc2');
  await press('Escape');
  // exhibition with Tall Order at sunset
  await ev(() => { Object.assign(window.__cc.set, { rival: 'tall', tod: 'sunset', players: 1, versus: false }); });
  await press('ArrowUp', 2); await press('Enter'); console.log('setup?', await scr()); await shot('setup');
  await press('Enter'); await press('Enter'); console.log('ex match', await scr());
  await p.waitForTimeout(6000); await shot('tall-sunset');
  await ev(() => { Object.assign(window.__cc.set, { rival: 'twins', tod: 'snow' }); });
  await press('Escape'); await press('ArrowDown'); await press('Enter'); console.log('quit to', await scr());
  await press('Enter'); await press('Enter'); await press('Enter'); console.log('ex2', await scr());
  await p.waitForTimeout(6000); await shot('twins-snow');
  console.log('errors', errs.slice(0, 5)); await b.close();
})();
