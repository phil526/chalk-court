// Plays the human side with a simple "average player" bot and reports score + shot stats.
const { chromium } = require('playwright');
(async () => {
  const [,, file, stage, diff, runs, mode] = process.argv;
  const b = await chromium.launch();
  const all = [];
  for (let r = 0; r < (+runs || 3); r++) {
    const p = await b.newPage({ viewport: { width: 1024, height: 576 } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(([s, d]) => localStorage.setItem('chalkcourt.settings', JSON.stringify({ team: 0, stage: +s, minutes: 2, diff: +d, music: false, night: false, players: 1, catchup: false })), [stage, diff]);
    await p.addInitScript(md => { window.__mode = md; }, mode || '');
    await p.goto('file://' + file + '?speed=4');
    await p.waitForFunction(() => window.__cc.screen === 'title');
    for (let i = 0; i < 4; i++) { await p.keyboard.down('Enter'); await p.waitForTimeout(100); await p.keyboard.up('Enter'); await p.waitForTimeout(250); }
    await p.waitForFunction(() => window.__cc.screen === 'match');
    await p.evaluate(() => {
      const m = window.__cc.match; const st = { shots: [0, 0], made: [0, 0], blocked: [0, 0], stolen: [0, 0] }; window.__st = st;
      const rs = m.releaseShot.bind(m); m.releaseShot = (pl, k) => { rs(pl, k); const s = m.ball.shot; if (s) { st.shots[pl.team]++; if (s.made) st.made[pl.team]++; const key = pl.team + k; st[key] = st[key] || [0, 0]; st[key][0]++; if (s.made) st[key][1]++; } };
      const o = m.pop.bind(m); m.pop = (t, ...a) => { if (t === 'BLOCKED!') st.blocked[m.ball.holder ? 0 : 0]++; return o(t, ...a); };
      let hold = 0, last = 0;
      const step = m.step.bind(m);
      m.step = (dt, pads, prs) => {
        const me = m.ctl[0], bl = m.ball, pad = { ...pads[0] }, pr = { a: false, b: false, c: false };
        if (me && m.phase === 'play') {
          last += dt;
          const rim = m.rim(me.team);
          let tx = bl.x, ty = bl.y; pad.t = false;
          if (bl.holder === me) {
            hold += dt; tx = rim.x - 30 * m.dir(me.team); ty = rim.y; if (window.__mode === 'sloppy') { tx = rim.x - (180 + 80 * Math.sin(m.time * 0.9)) * m.dir(me.team); ty = rim.y + 70 * Math.sin(m.time * 1.7); } pad.t = window.__mode !== 'jump' && me.turbo > 20;
            const d = Math.hypot(me.x - rim.x, me.y - rim.y);
            if (window.__mode === 'sloppy' ? (hold > (window.__hw || (window.__hw = 1.5 + Math.random() * 3)) && last > 0.4 && (window.__hw = 0, 1)) : ((d < (window.__mode === 'jump' ? 230 : 110) || hold > 3.5) && last > 0.4)) { pr.b = true; last = 0; }
          } else {
            hold = 0;
            if (bl.holder && bl.holder.team === me.team) { tx = rim.x - 120 * m.dir(me.team); ty = rim.y + 40; }
            else if (bl.holder && Math.hypot(bl.holder.x - me.x, bl.holder.y - me.y) < 26 && last > 0.6) { pr.a = true; last = 0; }
          }
          const dx = tx - me.x, dy = ty - me.y, l = Math.hypot(dx, dy);
          pad.x = l > 6 ? dx / l : 0; pad.y = l > 6 ? dy / l : 0;
        }
        return step(dt, [pad], [pr]);
      };
    });
    await p.waitForFunction(() => window.__cc.screen === 'results' || window.__cc.screen === 'half' ? (window.__cc.screen === 'half' && (window.__k = 1), window.__cc.screen === 'results') : false, null, { timeout: 120000, polling: 500 }).catch(() => {});
    // halftime may stop us: press shoot to continue until results
    for (let i = 0; i < 60; i++) {
      const s = await p.evaluate(() => window.__cc.screen);
      if (s === 'results') break;
      if (s === 'half') { await p.keyboard.down('k'); await p.waitForTimeout(100); await p.keyboard.up('k'); }
      await p.waitForTimeout(1500);
    }
    const res = await p.evaluate(() => { const m = window.__cc.match; const t = k => [0, 1].map(tm => m.players.filter(q => q.team === tm).reduce((a, q) => a + q.st[k], 0)); return { score: m.score, stl: t('stl'), blk: t('blk'), st: window.__st }; });
    all.push(res); console.log(JSON.stringify(res), errs.slice(0, 3));
    await p.close();
  }
  await b.close();
})();
