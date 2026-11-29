import { loadAssets, IMG, CHARS, STAGES, TEAMS, SHEETS, KITS, charById, sheetFor, BALLS, BALL_SKINS } from './assets';
import { poll, pressed, pressedP, setupTouch, setTouchLabels, usingTouch, setTwoPlayer, controlsHint, Pad, lastSrc, isXbox, padsLost, touchTick, takeTouchTap, setTouchEdit, touchLayout, saveTouchLayout, resetTouchLayout } from './input';
import { unlock, sfx, music, settings as audioSettings, audioReady } from './audio';
import { Match, Settings, Mode, Player, Press } from './match';
import { VW, VH, text, drawSprite, drawMatch, INK } from './render';
import { prog, saveProg, award, checkUnlocks, unlocked, fresh_, STICKERS, UNLOCKS, CUP } from './progress';

const cv = document.getElementById('game') as HTMLCanvasElement;
const g = cv.getContext('2d')!;
g.imageSmoothingEnabled = false;
type Screen = 'loading' | 'title' | 'menu' | 'setup' | 'select' | 'match' | 'pause' | 'half' | 'results' | 'cup' | 'minis' | 'stickers' | 'options' | 'controls' | 'touchedit';
let screen: Screen = 'loading';
let match: Match | null = null;
const cam = { x: 0, y: 0 };
let t = 0, row = 0;
let clickAt: { x: number; y: number } | null = null;
const LS = 'chalkcourt.settings';
type Sets = Settings & { music: boolean; players: number; versus: boolean; catchup: boolean; pickups: boolean; ball: number; p1: string; p2: string; kit: number; screen: number; autosw: number };
const set: Sets = { team: 0, stage: 0, minutes: 3, diff: 1, music: true, night: false, starter: 0, players: 1, versus: false, catchup: true, pickups: true, ball: 0, p1: 'pip', p2: 'bramble', kit: 0, screen: isXbox ? 1 : 0, autosw: 0 };
try { Object.assign(set, JSON.parse(localStorage.getItem(LS) || '{}')); } catch { }
const save = () => { try { localStorage.setItem(LS, JSON.stringify(set)); } catch { } };
const MINUTES = [2, 3, 5];
const LEVELS = ['EASY', 'NORMAL', 'HARD'];
const PLAYERS = ['1 PLAYER', '2P CO-OP', '2P VERSUS'];
const MINIS: { mode: Mode; name: string; blurb: string; key: 'three' | 'dunk' | 'around' }[] = [
  { mode: 'three', name: '3-POINT CONTEST', blurb: '5 racks, 60 seconds. Time the meter. The last ball of each rack is worth 2.', key: 'three' },
  { mode: 'dunk', name: 'DUNK CONTEST', blurb: '3 dunks, 3 judges. Hold turbo for a flying dunk; push up, down or neither to change the style.', key: 'dunk' },
  { mode: 'around', name: 'AROUND THE CHALK', blurb: 'Score from all 7 chalk spots in order before the clock runs out.', key: 'around' },
];
(window as any).__cc = { get match() { return match; }, get screen() { return screen; }, prog, set };

// SCREEN SIZE shrinks the picture so nothing is cut off on TVs that crop the edges
const SCREEN_SIZES = [1, 0.95, 0.9];
const SCREEN_NAMES = ['FULL', '95% (TV SAFE)', '90%'];
function fit() {
  const w = innerWidth, h = innerHeight;
  const s = Math.min(w / VW, h / VH) * (SCREEN_SIZES[set.screen] ?? 1);
  const k = s >= 1 ? Math.floor(s * 4) / 4 : s;
  cv.style.width = `${Math.floor(VW * k)}px`; cv.style.height = `${Math.floor(VH * k)}px`;
}
addEventListener('resize', fit); fit();
const firstInput = () => { unlock(); if (screen !== 'match') music(set.music); };
addEventListener('keydown', firstInput); addEventListener('pointerdown', firstInput);
// full screen: Xbox asks for it on the first click or key press (browsers only allow it then)
const canFull = !!(document.fullscreenEnabled && document.documentElement.requestFullscreen);
const isFull = () => !!document.fullscreenElement;
let fullNote = 0;
function goFull(on: boolean) {
  try {
    const p = on ? document.documentElement.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions) : document.exitFullscreen();
    p?.catch(() => { fullNote = 3; });
  } catch { fullNote = 3; }
}
if (isXbox && canFull) {
  const once = () => { if (!isFull()) goFull(true); removeEventListener('pointerdown', once); removeEventListener('keydown', once); };
  addEventListener('pointerdown', once); addEventListener('keydown', once);
}
addEventListener('fullscreenchange', fit);
let lostSeen = padsLost;
// button names that match what you are holding
const padNames = () => lastSrc === 'pad';
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  clickAt = { x: (e.clientX - r.left) / r.width * VW, y: (e.clientY - r.top) / r.height * VH };
});
setupTouch(document.body, firstInput);

// ------------------------------------------------------------------ what we are playing
type Ctx = 'ex' | 'cup' | 'mini';
let ctx: Ctx = 'ex';
let miniIdx = 0;
let selStep = 0;              // 0: player 1 picks, 1: player 2 picks
let halfT = 0;
let resultRow = 0, pauseRow = 0;
let cupNote = '';             // message on the cup screen after a round
let recorded = false;

const base = (team: number) => CHARS.filter(c => c.team === team && !c.hidden).map(c => c.id);
const roster = (team: number) => CHARS.filter(c => c.team === team && (!c.hidden || unlocked(c.id))).map(c => c.id);
const kitsOpen = () => [0, ...(unlocked('away') ? [1] : []), ...(unlocked('champ') ? [2] : [])];
function lineup(team: number, first: string[], extra?: string) {
  const out = [...first];
  for (const id of base(team)) if (!out.includes(id) && out.length < 3) out.push(id);
  if (extra && out.length === 3 && !out.includes(extra)) out[2] = extra;
  return out.slice(0, 3);
}
const p1Team = () => charById(set.p1).team;
const ballSkin = () => (set.ball === 1 && unlocked('gold') ? 6 : set.ball === 2 && unlocked('rainbow') ? 7 : 0);

function startMatch() {
  audioSettings.music = set.music;
  fresh_.stickers.length = 0; fresh_.unlocks.length = 0; recorded = false;
  const team = p1Team();
  let s: Settings;
  if (ctx === 'mini') {
    s = { team, stage: 0, minutes: 1, diff: 1, night: false, mode: MINIS[miniIdx].mode, lineups: team === 0 ? [[set.p1], []] : [[], [set.p1]], kits: [set.kit, set.kit], ball: ballSkin() };
    setTwoPlayer(false);
  } else if (ctx === 'cup') {
    const run = prog.cup!, rd = CUP[run.round];
    const rival = 1 - run.team, hidden = CHARS.find(c => c.team === rival && c.hidden)!.id;
    const lu: [string[], string[]] = [[], []];
    lu[run.team] = lineup(run.team, [run.starter]); lu[rival] = lineup(rival, [], rd.mystery ? hidden : undefined);
    s = { team: run.team, stage: rd.stage, minutes: 2, diff: rd.diff, night: rd.night, mode: 'match', lineups: lu, kits: run.team === 0 ? [run.kit, 0] : [0, run.kit],
      players: 1, catchup: set.catchup, pickups: set.pickups, starRate: rd.stars || 1, ball: ballSkin() };
    setTwoPlayer(false);
  } else {
    const lu: [string[], string[]] = [[], []];
    const t2 = charById(set.p2).team;
    if (set.players >= 2 && !set.versus) lu[team] = lineup(team, [set.p1, set.p2]);
    else lu[team] = lineup(team, [set.p1]);
    lu[1 - team] = set.players >= 2 && set.versus ? lineup(t2, [set.p2]) : lineup(1 - team, []);
    const kits: [number, number] = [0, 0]; kits[team] = set.kit;
    s = { team, stage: set.stage, minutes: set.minutes, diff: set.diff, night: set.night, mode: 'match', lineups: lu, kits,
      players: set.players, versus: set.versus, catchup: set.catchup, pickups: set.pickups, ball: ballSkin() };
    setTwoPlayer(set.players >= 2);
  }
  s.autoSwitch = set.autosw === 1 || (set.autosw === 0 && usingTouch);
  match = new Match(STAGES[s.stage], s);
  match.demo = /[?&]demo/.test(location.search);
  const m = match;
  cam.x = Math.max(0, Math.min(m.st.w - VW, m.mode === 'match' ? (m.x0 + m.x1) / 2 - VW / 2 : m.x1 - VW + 20)); cam.y = Math.max(0, m.cy - 170);
  screen = 'match';
  music(false);
  setTimeout(() => { if (screen === 'match') music(set.music); }, 1200);
}

function updateCamera(dt: number) {
  const m = match!;
  const b = m.ball;
  const f = b.hidden ? m.players[0] : b;
  const fz = b.hidden ? 0 : b.z;
  const tx = f.x - VW / 2 + (b.holder ? m.dir(b.holder.team) * 50 : 0);
  const ty = f.y - fz * 0.6 - 175;
  const rR = m.x1 - 28, rL = m.x0 + 28;
  let txx = tx;
  if (rR - f.x < 430) txx = Math.max(txx, rR + 44 - VW);
  if (f.x - rL < 430) txx = Math.min(txx, rL - 44);
  cam.x += (txx - cam.x) * Math.min(1, dt * 4);
  cam.y += (ty - cam.y) * Math.min(1, dt * 3);
  cam.x = Math.max(0, Math.min(m.st.w - VW, cam.x));
  cam.y = Math.max(0, Math.min(m.st.h - VH, cam.y));
}

let acc = 0, last = performance.now();
const SPEED = +(new URLSearchParams(location.search).get('speed') || 1);
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt;
  acc += dt;
  const STEP = 1 / 60;
  while (acc >= STEP) { for (let i = 0; i < SPEED; i++) tick(STEP); acc -= STEP; }
  draw();
  clickAt = null;
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ menu helpers
const confirm = () => pressed('a') || pressed('b') || pressed('start');
const back = () => pressed('back') || (!!clickAt && clickAt.x < 70 && clickAt.y < 22);
interface Row { label: string; value?: () => string; change?: (d: number) => void; go?: () => void; big?: boolean }
function listInput(rows: Row[], ys: number[]) {
  if (pressed('up')) { row = (row + rows.length - 1) % rows.length; sfx('menu'); }
  if (pressed('down')) { row = (row + 1) % rows.length; sfx('menu'); }
  row = Math.min(row, rows.length - 1);
  const r = rows[row];
  if (r.change && pressed('left')) { r.change(-1); sfx('menu'); }
  if (r.change && pressed('right')) { r.change(1); sfx('menu'); }
  if (confirm()) { if (r.go) { sfx('ok'); r.go(); } else if (r.change) { r.change(1); sfx('menu'); } return; }
  if (clickAt && clickAt.y > 22) {
    let best = -1, bd = 1e9;
    ys.forEach((y, i) => { const d = Math.abs(clickAt!.y - y); if (d < bd) { bd = d; best = i; } });
    if (bd < 12) {
      row = best; const rr = rows[best];
      if (rr.go) { sfx('ok'); rr.go(); } else if (rr.change) { rr.change(clickAt.x < VW / 2 ? -1 : 1); sfx('menu'); }
    }
  }
}
function drawList(rows: Row[], ys: number[], w = 300) {
  rows.forEach((r, i) => {
    const y = ys[i], on = i === row;
    if (r.big) {
      const bw = Math.max(140, r.label.length * 8 + 24);
      panel(VW / 2 - bw / 2, y - 11, bw, 22, on ? '#ffd23a' : '#3cc35a');
      text(g, r.label, VW / 2, y, 8, on ? INK : '#ffffff', 'center', on ? '' : INK, 3);
      return;
    }
    if (on) { g.fillStyle = '#3d2c4c'; g.fillRect(VW / 2 - w / 2, y - 8, w, 16); }
    if (r.value) {
      text(g, r.label, VW / 2 - w / 2 + 14, y, 8, '#cbbdd6', 'left');
      text(g, r.value(), VW / 2 + w / 2 - 14, y, 8, '#ffffff', 'right');
      if (on && r.change) { const k = Math.sin(t * 8) * 2; text(g, '<', VW / 2 - w / 2 - 6 - k, y, 8, '#ffd23a'); text(g, '>', VW / 2 + w / 2 + 6 + k, y, 8, '#ffd23a'); }
    } else text(g, (on ? '> ' : '') + r.label, VW / 2, y, 8, on ? '#ffd23a' : '#fff6e6');
  });
}
const spread = (n: number, y0: number, dy: number) => Array.from({ length: n }, (_, i) => y0 + i * dy);
const optY = () => { const n = optionRows().length, dy = n > 8 ? 17 : 20; return spread(n, 146 - (n - 1) * dy / 2, dy); };

// ------------------------------------------------------------------ screen rows
function menuRows(): Row[] {
  return [
    { label: 'EXHIBITION', go: () => { ctx = 'ex'; screen = 'setup'; row = 5; } },
    { label: 'CHALK CUP', go: () => { ctx = 'cup'; screen = 'cup'; row = 0; cupNote = ''; } },
    { label: 'MINI-GAMES', go: () => { ctx = 'mini'; screen = 'minis'; row = miniIdx; } },
    { label: 'STICKER BOOK', go: () => { screen = 'stickers'; row = 0; stickerTab = 0; } },
    { label: 'OPTIONS', go: () => { screen = 'options'; row = 0; } },
  ];
}
function setupRows(): Row[] {
  return [
    { label: 'STAGE', value: () => STAGES[set.stage].name.toUpperCase(), change: d => { set.stage = (set.stage + STAGES.length + d) % STAGES.length; save(); } },
    { label: 'TIME OF DAY', value: () => (set.night ? 'NIGHT' : 'DAY'), change: () => { set.night = !set.night; save(); } },
    { label: 'MATCH TIME', value: () => `${set.minutes} MIN`, change: d => { set.minutes = MINUTES[(MINUTES.indexOf(set.minutes) + MINUTES.length + d) % MINUTES.length] ?? 3; save(); } },
    { label: 'LEVEL', value: () => LEVELS[set.diff], change: d => { set.diff = (set.diff + 3 + d) % 3; save(); } },
    { label: 'PLAYERS', value: () => PLAYERS[set.players < 2 ? 0 : set.versus ? 2 : 1], change: d => { const i = ((set.players < 2 ? 0 : set.versus ? 2 : 1) + 3 + d) % 3; set.players = i ? 2 : 1; set.versus = i === 2; save(); } },
    { label: 'NEXT', big: true, go: () => { screen = 'select'; selStep = 0; } },
  ];
}
function optionRows(): Row[] {
  return [
    { label: 'MUSIC', value: () => (set.music ? 'ON' : 'OFF'), change: () => { set.music = !set.music; audioSettings.music = set.music; music(set.music); save(); } },
    { label: 'CATCH-UP HELP', value: () => (set.catchup ? 'ON' : 'OFF'), change: () => { set.catchup = !set.catchup; save(); } },
    { label: 'CHALK STARS', value: () => (set.pickups ? 'ON' : 'OFF'), change: () => { set.pickups = !set.pickups; save(); } },
    { label: 'BALL', value: () => BALL_SKINS[set.ball] + ([true, unlocked('gold'), unlocked('rainbow')][set.ball] ? '' : ' (LOCKED)'), change: d => { const open = [0, ...(unlocked('gold') ? [1] : []), ...(unlocked('rainbow') ? [2] : [])]; set.ball = open[(open.indexOf(set.ball) + open.length + d) % open.length] ?? 0; save(); } },
    { label: 'SCREEN SIZE', value: () => SCREEN_NAMES[set.screen] ?? 'FULL', change: d => { set.screen = (set.screen + 3 + d) % 3; save(); fit(); } },
    ...(canFull ? [{ label: 'FULL SCREEN', value: () => (isFull() ? 'ON' : 'OFF'), change: () => goFull(!isFull()) }] : []),
    { label: 'AUTO SWITCH', value: () => ['TOUCH ONLY', 'ON', 'OFF'][set.autosw] ?? 'TOUCH ONLY', change: d => { set.autosw = (set.autosw + 3 + d) % 3; save(); } },
    { label: 'TOUCH BUTTONS', go: () => { screen = 'touchedit'; setTouchEdit(true); } },
    { label: 'CONTROLS', go: () => { screen = 'controls'; } },
    { label: 'BACK', go: () => { screen = 'menu'; row = 4; } },
  ];
}
function cupRows(): Row[] {
  const run = prog.cup;
  if (!run) return [{ label: 'START A NEW CUP', big: true, go: () => { screen = 'select'; selStep = 0; } }, { label: 'BACK', go: () => { screen = 'menu'; row = 1; } }];
  return [
    { label: `PLAY ${CUP[run.round].name}`, big: true, go: () => { cupNote = ''; startMatch(); } },
    { label: 'GIVE UP THIS CUP', go: () => { prog.cup = null; saveProg(); cupNote = ''; row = 0; } },
    { label: 'BACK', go: () => { screen = 'menu'; row = 1; } },
  ];
}
function minisRows(): Row[] {
  return [...MINIS.map((mn, i) => ({ label: mn.name, go: () => { miniIdx = i; screen = 'select' as Screen; selStep = 0; } })), { label: 'BACK', go: () => { screen = 'menu'; row = 2; } }];
}

// ------------------------------------------------------------------ tick
function tick(dt: number) {
  const pads = poll();
  fullNote = Math.max(0, fullNote - dt);
  // a controller press also tries to start the sound (some browsers only allow it after a click)
  if (!audioReady() && (pressed('a') || pressed('b') || pressed('c') || pressed('start'))) firstInput();
  document.body.style.cursor = lastSrc === 'pad' ? 'none' : '';
  // controller unplugged or switched off mid-match: pause
  if (padsLost !== lostSeen) { lostSeen = padsLost; if (screen === 'match' && match?.mode === 'match') { screen = 'pause'; pauseRow = 0; music(false); } }
  const prs: Press[] = [0, 1].map(i => ({ a: pressedP(i, 'a'), b: pressedP(i, 'b'), c: pressedP(i, 'c') }));
  const pr = { a: pressed('a'), b: pressed('b'), c: pressed('c') };
  if (screen === 'title') {
    if (pressed('start') || pr.a || pr.b || pr.c || clickAt) { sfx('ok'); screen = 'menu'; row = 0; clickAt = null; }
  } else if (screen === 'menu') { if (back()) { screen = 'title'; return; } listInput(menuRows(), MENU_Y); }
  else if (screen === 'setup') { if (back()) { screen = 'menu'; row = 0; return; } listInput(setupRows(), SETUP_Y); }
  else if (screen === 'options') { if (back()) { screen = 'menu'; row = 4; return; } listInput(optionRows(), optY()); }
  else if (screen === 'touchedit') touchEditInput();
  else if (screen === 'controls') { if (back() || confirm() || clickAt) { screen = 'options'; row = optionRows().length - 2; } }
  else if (screen === 'cup') { if (back()) { screen = 'menu'; row = 1; return; } listInput(cupRows(), CUP_Y); }
  else if (screen === 'minis') { if (back()) { screen = 'menu'; row = 2; return; } listInput(minisRows(), spread(4, 92, 46)); }
  else if (screen === 'stickers') stickersInput();
  else if (screen === 'select') selectInput(pr);
  else if (screen === 'match') {
    const m = match!;
    // controller B is SUPER in play, so only Start/View (or Esc) pause
    if (pressed('start') || pressed('pause')) { screen = 'pause'; pauseRow = 0; sfx('menu'); music(false); return; }
    // touch: tap a teammate to pass straight to them (or, on defence, to take control of them)
    const tap = takeTouchTap();
    if (tap && m.mode === 'match') {
      const r = cv.getBoundingClientRect();
      const gx = (tap.x - r.left) / r.width * VW + cam.x, gy = (tap.y - r.top) / r.height * VH + cam.y;
      const h0 = m.human;
      const mate = m.teamOf(h0.team).filter(q => q !== h0 && Math.abs(q.x - gx) < 22 && gy > q.y - 52 && gy < q.y + 10)
        .sort((a, c) => Math.abs(a.x - gx) - Math.abs(c.x - gx))[0];
      if (mate) {
        if (m.ball.holder === h0 && !h0.act) m.doPass(h0, mate);
        else if (m.ball.holder !== h0) { m.ctl[0] = mate; mate.flash = 0.4; sfx('menu'); }
        prs[0].a = false;
      }
    }
    m.step(dt, pads, prs);
    updateCamera(dt);
    if (m.events.includes('half')) { m.events = m.events.filter(e => e !== 'half'); screen = 'half'; halfT = 0; music(false); }
    if (m.phase === 'over' && m.phaseT > (m.mode === 'match' ? 3.2 : 2.2)) { screen = 'results'; resultRow = 0; music(set.music); recordResult(); }
    const h = m.human;
    const has = m.ball.holder === h;
    if (m.mode !== 'match') setTouchLabels('', m.mode === 'dunk' ? 'DUNK' : 'SHOOT', '', false, true);
    else setTouchLabels(has ? (pads[0].t && m.oopTarget(h) ? 'OOP' : 'PASS') : pads[0].t ? 'SHOVE' : 'STEAL', has ? (m.canDunk(h, pads[0].t) ? 'DUNK' : 'SHOOT') : 'JUMP', has ? 'SUPER' : 'SWITCH', has && h.energy >= 100, true);
  } else if (screen === 'half') {
    halfT += dt;
    if ((halfT > 0.6 && (confirm() || clickAt)) || halfT > 9) { screen = 'match'; sfx('whistle'); music(set.music); }
  } else if (screen === 'pause') {
    if (pressed('up') || pressed('down')) { pauseRow = 1 - pauseRow; sfx('menu'); }
    const c = clickAt && hitRows(clickAt, [150, 178]);
    if (c !== null && c !== undefined) pauseRow = c;
    if (pressed('back')) { screen = 'match'; music(set.music); return; }
    if (confirm() || (c !== null && c !== undefined)) {
      sfx('ok');
      if (pauseRow === 0) { screen = 'match'; music(set.music); }
      else { match = null; music(set.music); setTwoPlayer(false); screen = ctx === 'cup' ? 'cup' : ctx === 'mini' ? 'minis' : 'menu'; row = 0; }
    }
  } else if (screen === 'results') {
    match!.step(dt, pads, [{ a: false, b: false, c: false }]);
    const opts = resultOpts();
    if (pressed('left') || pressed('up')) { resultRow = (resultRow + opts.length - 1) % opts.length; sfx('menu'); }
    if (pressed('right') || pressed('down')) { resultRow = (resultRow + 1) % opts.length; sfx('menu'); }
    const c = clickAt && clickAt.y > 262 ? (clickAt.x < VW / 2 ? 0 : 1) : null;
    if (c !== null) resultRow = Math.min(c, opts.length - 1);
    if (confirm() || c !== null) { sfx('ok'); opts[resultRow].go(); }
  }
  if (screen !== 'match' && screen !== 'touchedit') setTouchLabels('', 'OK', '', false, false);
  touchTick();
}
function hitRows(p: { x: number; y: number }, ys: number[]): number | null {
  for (let i = 0; i < ys.length; i++) if (Math.abs(p.y - ys[i]) < 12 && Math.abs(p.x - VW / 2) < 110) return i;
  return null;
}
const MENU_Y = spread(5, 120, 26);
const SETUP_Y = [56, 166, 182, 198, 214, 230, 252].slice(0, 6).map((y, i) => (i === 5 ? 252 : y));
const CUP_Y = [222, 246, 266];

// ------------------------------------------------------------------ character select
function selTeam() {
  if (selStep === 1) return set.versus ? 1 - p1Team() : p1Team();
  return p1Team();
}
function selectInput(pr: { a: boolean; b: boolean; c: boolean }) {
  const team = selTeam();
  let ids = roster(team);
  if (selStep === 1 && !set.versus) ids = ids.filter(id => id !== set.p1);
  const key = selStep === 0 ? 'p1' : 'p2';
  if (!ids.includes(set[key])) set[key] = ids[0];
  let i = ids.indexOf(set[key]);
  const goBack = () => { if (selStep === 1) { selStep = 0; return; } screen = ctx === 'ex' ? 'setup' : ctx === 'cup' ? 'cup' : 'minis'; row = 0; };
  if (back()) { goBack(); return; }
  if (pressed('left')) { i = (i + ids.length - 1) % ids.length; sfx('menu'); }
  if (pressed('right')) { i = (i + 1) % ids.length; sfx('menu'); }
  set[key] = ids[i];
  const teamLocked = selStep === 1;
  if (!teamLocked && (pressed('up') || pressed('down'))) { const r = roster(1 - team); set.p1 = r[0]; sfx('menu'); }
  const changeKit = () => { const ks = kitsOpen(); set.kit = ks[(ks.indexOf(set.kit) + 1) % ks.length] ?? 0; sfx('menu'); };
  if (pr.c && !pressed('back') && selStep === 0) changeKit();
  const done = () => {
    sfx('ok'); save();
    if (ctx === 'ex' && set.players >= 2 && selStep === 0) { selStep = 1; return; }
    if (ctx === 'cup') { prog.cup = { team: p1Team(), starter: set.p1, round: 0, continues: 3, kit: set.kit }; saveProg(); screen = 'cup'; row = 0; return; }
    startMatch();
  };
  if (pr.a || pr.b || pressed('start')) { done(); return; }
  if (clickAt) {
    const { x, y } = clickAt;
    if (y > 212 && y < 246 && x > 404 && selStep === 0) { changeKit(); return; }
    if (y > 22 && y < 44 && !teamLocked) { const tm = x < VW / 2 ? 0 : 1; if (tm !== team) { set.p1 = roster(tm)[0]; sfx('menu'); } return; }
    if (y > 44 && y < 214) {
      const n = ids.length, cw = (480 - (n - 1) * 12) / n;
      const k = Math.max(0, Math.min(n - 1, Math.floor((x - 16) / (cw + 12))));
      if (k === i) done(); else { set[key] = ids[k]; sfx('menu'); }
    }
  }
  save();
}

// ------------------------------------------------------------------ results and progress
function resultOpts(): { label: string; go: () => void }[] {
  const toMenu = () => { match = null; setTwoPlayer(false); screen = 'menu'; row = 0; };
  if (ctx === 'cup') return [{ label: 'CONTINUE', go: () => { match = null; screen = 'cup'; row = 0; } }];
  if (ctx === 'mini') return [{ label: 'TRY AGAIN', go: startMatch }, { label: 'MENU', go: () => { match = null; screen = 'minis'; row = miniIdx; } }];
  return [{ label: 'PLAY AGAIN', go: startMatch }, { label: 'MENU', go: toMenu }];
}
let potm: Player | null = null;
let newBest = false;
function rating(p: Player, m: Match) { return p.st.pts + 1.5 * p.st.ast + p.st.reb + 2 * p.st.stl + 2 * p.st.blk + (p.team === m.winner ? 2 : 0); }
function recordResult() {
  if (recorded || !match) return;
  recorded = true;
  const m = match;
  if (m.mode !== 'match') {
    const key = MINIS[miniIdx].key, sc = m.mini.score;
    newBest = sc > prog.mini[key];
    if (newBest) prog.mini[key] = sc;
    if (key === 'three' && sc >= 15) award('three');
    if (key === 'dunk' && sc >= 75) award('dunk');
    if (key === 'around' && m.mini.spot >= 7) award('around');
    saveProg(); checkUnlocks(); return;
  }
  potm = [...m.players].sort((a, c) => rating(c, m) - rating(a, m))[0];
  const team = m.s.team, versus = !!m.s.versus && (m.s.players || 1) >= 2;
  const won = m.winner === team && !versus;
  const margin = Math.abs(m.score[0] - m.score[1]);
  prog.games++;
  if (!versus) {
    if (won) { prog.wins++; prog.streak++; prog.records.bestStreak = Math.max(prog.records.bestStreak, prog.streak); prog.records.biggestWin = Math.max(prog.records.biggestWin, margin); }
    else prog.streak = 0;
  }
  const mine = m.players.filter(p => m.ctlTeam.includes(p.team));
  for (const p of mine) if (p.st.pts > prog.records.mostPts) { prog.records.mostPts = p.st.pts; prog.records.mostPtsBy = p.def.name; }
  const ts = m.players.filter(p => p.team === team);
  const stl = ts.reduce((a, p) => a + p.st.stl, 0), blk = ts.reduce((a, p) => a + p.st.blk, 0), dnk = ts.reduce((a, p) => a + p.st.dnk, 0);
  prog.records.mostSteals = Math.max(prog.records.mostSteals, stl); prog.records.mostDunks = Math.max(prog.records.mostDunks, dnk);
  for (const f of m.flags) award(f);
  if (stl >= 6) award('steals');
  if (blk >= 4) award('blocks');
  if (versus) award('versus');
  if (won) {
    award('win');
    if (margin >= 10) award('rout');
    if (m.golden) award('golden');
    if (m.s.night) award('night');
    if (!prog.stagesWon.includes(m.s.stage)) prog.stagesWon.push(m.s.stage);
    if (prog.stagesWon.length >= 3) award('tour');
    if (m.s.diff === 2) award('hard');
    if ((m.s.players || 1) >= 2) award('coop');
    if (m.deficit[team] >= 8) award('comeback');
  }
  if (potm && m.ctlTeam.includes(potm.team) && !prog.potm.includes(potm.def.id)) prog.potm.push(potm.def.id);
  if (prog.potm.length >= 4) award('potm');
  if (ctx === 'cup' && prog.cup) {
    const run = prog.cup, rd = CUP[run.round];
    if (won) {
      run.round++;
      if (run.round >= CUP.length) { prog.cupWins[run.team]++; prog.cup = null; award('cup'); cupNote = 'CHAMPIONS'; }
      else cupNote = `${rd.name} WON!`;
    } else {
      run.continues--;
      if (run.continues < 0) { prog.cup = null; cupNote = 'CUP OVER'; }
      else cupNote = `LOST: ${run.continues} ${run.continues === 1 ? 'TRY' : 'TRIES'} LEFT`;
    }
  }
  saveProg(); checkUnlocks();
}

// ------------------------------------------------------------------ sticker book
let stickerTab = 0;
function stickersInput() {
  if (back()) { screen = 'menu'; row = 3; return; }
  if (pressed('a') || pressed('b') || pressed('start')) { stickerTab = 1 - stickerTab; sfx('menu'); }
  if (stickerTab === 0) {
    if (pressed('left')) row = (row + 23) % 24; if (pressed('right')) row = (row + 1) % 24;
    if (pressed('up')) row = (row + 18) % 24; if (pressed('down')) row = (row + 6) % 24;
  }
  if (clickAt) {
    const { x, y } = clickAt;
    if (y > 20 && y < 36) { stickerTab = x < VW / 2 ? 0 : 1; return; }
    if (stickerTab === 0 && y > 40 && y < 244) { const c = Math.floor((x - 20) / 80), r = Math.floor((y - 42) / 50); if (c >= 0 && c < 6 && r >= 0 && r < 4) row = r * 6 + c; }
  }
}

// ------------------------------------------------------------------ drawing
function bg(stage = 0, speed = 14) {
  const st = STAGES[stage];
  const x = ((t * speed) % (st.w - VW) + (st.w - VW)) % (st.w - VW);
  g.drawImage(IMG['stage-' + st.id], Math.round(x), 30, VW, VH, 0, 0, VW, VH);
}
function panel(x: number, y: number, w: number, h: number, fill = '#2d2139') {
  g.fillStyle = INK; g.fillRect(x - 2, y - 2, w + 4, h + 4);
  g.fillStyle = fill; g.fillRect(x, y, w, h);
}
function logo(y: number, size = 32) {
  text(g, 'CHALK COURT', VW / 2 + size / 10, y + size / 10, size, '#ee3b3b', 'center', INK, size / 3);
  text(g, 'CHALK COURT', VW / 2, y, size, '#ffd23a', 'center', INK, size / 3);
}
function backChip() {
  panel(6, 6, 52, 12, '#3d2c4c');
  text(g, usingTouch ? '< BACK' : padNames() ? 'B BACK' : 'ESC', 32, 12, 8, '#cbbdd6', 'center', '', 0);
}
function face(id: string, x: number, y: number, w = 26, h = 20) { g.drawImage(IMG[id + '-face'], 3, 4, 34, 26, x, y, w, h); }
function dim(alpha = 0.72) { g.fillStyle = `rgba(31,22,40,${alpha})`; g.fillRect(0, 0, VW, VH); }

function draw() {
  g.imageSmoothingEnabled = false;
  if (screen === 'loading') { g.fillStyle = '#1f1628'; g.fillRect(0, 0, VW, VH); text(g, 'LOADING...', VW / 2, VH / 2, 8); return; }
  if (screen === 'title') { drawTitle(); return; }
  if (screen === 'menu') {
    bg(0, 10); dim(0.55); logo(46);
    text(g, '3 ON 3 PLAYGROUND HOOPS', VW / 2, 80, 8, '#fff6e6');
    panel(VW / 2 - 120, 104, 240, 132, 'rgba(45,33,57,0.9)');
    drawList(menuRows(), MENU_Y, 220);
    text(g, `STICKERS ${prog.stickers.length}/24   WINS ${prog.wins}   CUPS ${prog.cupWins[0] + prog.cupWins[1]}`, VW / 2, 254, 8, '#cbbdd6');
    backChip(); return;
  }
  if (screen === 'setup') { drawSetup(); return; }
  if (screen === 'select') { drawSelect(); return; }
  if (screen === 'options') {
    bg(1, 8); dim(); text(g, 'OPTIONS', VW / 2, 20, 16, '#ffd23a');
    panel(VW / 2 - 160, 54, 320, 186, '#2d2139');
    drawList(optionRows(), optY(), 300);
    if (fullNote > 0) text(g, 'USE THE BROWSER MENU FOR FULL SCREEN', VW / 2, 48, 8, '#ff8a7a', 'center', '', 0);
    text(g, OPT_HINT[optionRows()[row]?.label] || '', VW / 2, 252, 8, '#8a7c98', 'center', '', 0);
    backChip(); return;
  }
  if (screen === 'controls') { drawControls(); return; }
  if (screen === 'touchedit') { drawTouchEdit(); return; }
  if (screen === 'cup') { drawCup(); return; }
  if (screen === 'minis') { drawMinis(); return; }
  if (screen === 'stickers') { drawStickers(); return; }
  if (match && ['match', 'pause', 'results', 'half'].includes(screen)) {
    drawMatch(g, match, cam);
    if (screen === 'match' && match.phase === 'intro') {
      const m = match;
      panel(VW / 2 - 140, 112, 280, 52);
      if (m.mode === 'match') {
        text(g, ctx === 'cup' ? CUP[prog.cup?.round ?? 0].name : m.st.name.toUpperCase(), VW / 2, 126, 16, '#ffd23a');
        text(g, `${TEAMS[0].name.toUpperCase()} V ${TEAMS[1].name.toUpperCase()}`, VW / 2, 146, 8);
        if (ctx === 'cup') text(g, CUP[prog.cup?.round ?? 0].twist.toUpperCase(), VW / 2, 158, 8, '#cbbdd6', 'center', '', 0);
      } else {
        text(g, MINIS[miniIdx].name, VW / 2, 126, 16, '#ffd23a');
        text(g, m.mode === 'dunk' ? 'TURBO + SHOOT NEAR THE HOOP' : 'PRESS SHOOT WHEN THE MARKER IS GREEN', VW / 2, 148, 8);
      }
    }
    if (screen === 'pause') {
      dim(0.7);
      text(g, 'PAUSED', VW / 2, 110, 16, '#ffd23a');
      ['RESUME', ctx === 'cup' ? 'QUIT TO CUP' : 'QUIT TO MENU'].forEach((s, i) => text(g, (pauseRow === i ? '> ' : '  ') + s, VW / 2, 150 + i * 28, 8, pauseRow === i ? '#ffd23a' : '#fff6e6'));
      if (match.mode === 'match' && (match.s.players || 1) >= 2) controlsHint().forEach((s, i) => text(g, s, VW / 2, 222 + i * 14, 8, '#cbbdd6', 'center', '', 0));
    }
    if (screen === 'half') drawStats(match, 'HALF TIME');
    if (screen === 'results') drawResults();
  }
}

function drawTitle() {
  bg(0);
  dim(0.35);
  logo(56);
  text(g, '3 ON 3 PLAYGROUND HOOPS', VW / 2, 92, 8, '#fff6e6');
  CHARS.filter(c => !c.hidden).forEach((c, i) => {
    const x = 66 + i * 76, y = 214;
    g.fillStyle = 'rgba(26,16,32,0.35)'; g.beginPath(); g.ellipse(x, y, 16, 4, 0, 0, Math.PI * 2); g.fill();
    const fr = Math.floor(t * 2 + i) % 2;
    const mode = (Math.floor(t / 3) + i) % 4;
    drawSprite(g, c.id, mode === 0 ? 'celebrate' : mode === 2 ? 'guard' : 'idle', mode === 0 ? Math.floor(t * 6) % 4 : mode === 2 ? Math.floor(t * 5) % 3 : fr, x, y, i < 3 ? 1 : -1);
    text(g, c.name.toUpperCase(), x, 226, 8, i < 3 ? TEAMS[0].light : TEAMS[1].light);
  });
  if (Math.floor(t * 2) % 2 === 0) text(g, usingTouch ? 'TAP TO PLAY' : padNames() ? 'PRESS A' : 'PRESS START', VW / 2, 252, 16, '#ffffff');
  text(g, padNames() ? 'STICK MOVE  X PASS  A SHOOT  B SUPER  RB TURBO' : 'ARROWS MOVE  J PASS  K SHOOT  L SUPER  SPACE TURBO', VW / 2, 276, 8, '#cbbdd6', 'center', INK, 3);
}

function statBar(label: string, v: number, x: number, y: number) {
  text(g, label, x, y, 8, '#cbbdd6', 'left', '', 0);
  g.fillStyle = INK; g.fillRect(x + 58, y - 4, 102, 8);
  g.fillStyle = '#4a3a5a'; g.fillRect(x + 59, y - 3, 100, 6);
  g.fillStyle = v > 0.75 ? '#3cc35a' : v > 0.5 ? '#ffd23a' : '#ff7a20'; g.fillRect(x + 59, y - 3, Math.round(100 * Math.max(0.08, Math.min(1, v))), 6);
}
function drawSelect() {
  bg(set.stage, 6);
  dim(0.78);
  const team = selTeam();
  const two = ctx === 'ex' && set.players >= 2;
  text(g, selStep === 1 ? 'PLAYER 2: CHOOSE' : two ? 'PLAYER 1: CHOOSE' : ctx === 'mini' ? 'WHO IS PLAYING?' : 'CHOOSE YOUR PLAYER', VW / 2, 12, 8, selStep === 1 ? '#ff98b4' : '#ffd23a');
  [0, 1].forEach(tm => {
    const x = tm === 0 ? 40 : VW / 2 + 8, on = team === tm;
    panel(x, 24, VW / 2 - 48, 14, on ? TEAMS[tm].colour : '#2d2139');
    text(g, TEAMS[tm].name.toUpperCase(), x + (VW / 2 - 48) / 2, 31, 8, on ? '#ffffff' : '#8a7c98', 'center', on ? INK : '', on ? 3 : 0);
  });
  let ids = roster(team);
  if (selStep === 1 && !set.versus) ids = ids.filter(id => id !== set.p1);
  const cur = selStep === 0 ? set.p1 : set.p2;
  const n = ids.length, cw = (480 - (n - 1) * 12) / n, sc = n <= 3 ? 2 : n === 4 ? 1.5 : 1.4;
  const kit = selStep === 0 ? set.kit : 0;
  ids.forEach((id, i) => {
    const c = charById(id);
    const x = 16 + i * (cw + 12), on = id === cur;
    panel(x, 46, cw, 160, on ? '#3d2c4c' : '#2d2139');
    if (on) { g.strokeStyle = selStep === 1 ? '#ff98b4' : '#ffd23a'; g.lineWidth = 2; g.strokeRect(x - 1, 45, cw + 2, 162); }
    g.fillStyle = 'rgba(26,16,32,0.4)'; g.beginPath(); g.ellipse(x + cw / 2, 194, 17 * sc, 3.5 * sc, 0, 0, 7); g.fill();
    const anim = on ? 'taunt' : 'idle';
    const fr = on ? Math.floor(t * 6) % 4 : Math.floor(t * 2 + i) % 2;
    const a = SHEETS.anims[anim];
    const lift = on ? a.lift[fr] * sc : 0;
    const sx = x + cw / 2 - 32 * sc, sy = 196 - 76 * sc - lift;
    const sheet = sheetFor(id, kit);
    g.drawImage(IMG[sheet] as any, fr * 64, a.row * 80, 64, 80, sx, sy, 64 * sc, 80 * sc);
    const anc = a.ball[fr];
    if (on && anc) {
      const bx = sx + (32 + anc[0]) * sc, by = sy + (76 - anc[1]) * sc;
      g.save(); g.translate(Math.round(bx), Math.round(by)); if (Math.floor(t * 12) % 2) g.scale(-1, 1);
      g.drawImage(IMG.ball, -11 * sc, -11 * sc, 22 * sc, 22 * sc); g.restore();
    }
    if (c.hidden) text(g, 'NEW!', x + cw - 18, 56, 8, '#9cf08a');
    text(g, c.name.toUpperCase(), x + cw / 2, 198, 8, on ? '#ffd23a' : '#fff6e6');
  });
  const c = charById(cur);
  statBar('SPEED', (c.speed - 0.75) / 0.45, 24, 222); statBar('SHOOT', c.shoot / 0.7, 24, 236); statBar('3 PT', c.three / 0.8, 24, 250);
  statBar('DUNK', c.dunk, 230, 222); statBar('STEAL', c.steal, 230, 236); statBar('BLOCK', c.block, 230, 250);
  if (selStep === 0) {
    const open = kitsOpen().length > 1;
    panel(406, 215, 96, 28, open ? '#3d2c4c' : '#2d2139');
    text(g, 'KIT', 454, 222, 8, '#cbbdd6', 'center', '', 0);
    text(g, KITS[set.kit].name, 454, 235, 8, open ? '#ffd23a' : '#8a7c98', 'center', '', 0);
    text(g, open ? (usingTouch ? 'TAP TO CHANGE' : padNames() ? 'Y CHANGE' : 'L / Y CHANGE') : 'LOCKED', 454, 252, 8, '#8a7c98', 'center', '', 0);
  }
  text(g, 'SUPER: ' + c.special, VW / 2, 266, 8, c.colour);
  text(g, usingTouch ? 'TAP A PLAYER, TAP AGAIN TO PICK' : padNames() ? 'LEFT/RIGHT PLAYER  UP/DOWN TEAM  A PICK  B BACK' : 'LEFT/RIGHT PLAYER  UP/DOWN TEAM  K PICK', VW / 2, 280, 8, '#cbbdd6', 'center', '', 0);
  backChip();
}

function drawSetup() {
  bg(set.stage, 0);
  dim(0.72);
  text(g, 'EXHIBITION', VW / 2, 14, 16, '#ffd23a');
  const sel = (r: number) => row === r;
  panel(VW / 2 - 140, 30, 280, 124, sel(0) ? '#3d2c4c' : '#2d2139');
  const st = STAGES[set.stage];
  text(g, 'STAGE', VW / 2, 40, 8, '#cbbdd6', 'center', '', 0);
  text(g, st.name.toUpperCase(), VW / 2, 56, 8, '#ffd23a');
  if (sel(0)) { const k = Math.sin(t * 8) * 2; text(g, '<', VW / 2 - 150 - k, 56, 8, '#ffd23a'); text(g, '>', VW / 2 + 150 + k, 56, 8, '#ffd23a'); }
  const tw = Math.round(st.w / 360 * 40);
  g.imageSmoothingEnabled = true;
  if (st.sky) g.drawImage(IMG[`stage-${st.id}${set.night ? '-night' : ''}-sky`], 0, 0, st.w, st.h, VW / 2 - 132, 70, tw, 40);
  g.drawImage(IMG[`stage-${st.id}${set.night ? '-night' : ''}`], 0, 0, st.w, st.h, VW / 2 - 132, 70, tw, 40);
  g.imageSmoothingEnabled = false;
  wrap(st.blurb, VW / 2 - 132 + tw + 8, 74, 260 - tw - 8);
  const rows: Row[] = setupRows().map((r, i) => (i === 0 ? { label: '' } : r));
  drawList(rows, SETUP_Y.map((y, i) => (i === 0 ? -100 : y)), 280);
  if (set.players >= 2 && usingTouch) text(g, '2 PLAYERS NEEDS A KEYBOARD OR CONTROLLERS', VW / 2, 274, 8, '#ff8a7a', 'center', '', 0);
  else if (set.players >= 2) controlsHint().forEach((s, i) => text(g, s, VW / 2, 270 + i * 11, 8, '#8a7c98', 'center', '', 0));
  else text(g, usingTouch ? 'TAP A ROW TO CHANGE IT' : 'UP/DOWN TO PICK, LEFT/RIGHT TO CHANGE', VW / 2, 278, 8, '#cbbdd6', 'center', '', 0);
  backChip();
}
function wrap(s: string, x: number, y: number, w: number, colour = '#fff6e6', align: CanvasTextAlign = 'left') {
  g.font = `8px "Press Start 2P", monospace`;
  const words = s.split(' '); let line = ''; let yy = y;
  for (const wd of words) {
    const tst = line ? line + ' ' + wd : wd;
    if (g.measureText(tst).width > w && line) { text(g, line, x, yy, 8, colour, align, '', 0); line = wd; yy += 11; }
    else line = tst;
  }
  if (line) text(g, line, x, yy, 8, colour, align, '', 0);
  return yy;
}

function drawControls() {
  bg(1, 8); dim(0.8);
  text(g, 'CONTROLS', VW / 2, 18, 16, '#ffd23a');
  const L = [
    ['MOVE', 'ARROWS / WASD / STICK'], ['PASS / STEAL', 'J  (PAD X)'], ['SHOOT / JUMP', 'K  (PAD A)'], ['SUPER / SWITCH', 'L  (PAD B OR Y)'], ['TURBO', 'SPACE  (PAD BUMPERS)'],
    ['ALLEY-OOP', 'TURBO + PASS NEAR THE HOOP'], ['SHOVE', 'TURBO + STEAL'], ['FLYING DUNK', 'TURBO + SHOOT FROM RANGE'],
  ];
  L.forEach(([a, b], i) => { text(g, a, 60, 48 + i * 16, 8, '#cbbdd6', 'left', '', 0); text(g, b, 452, 48 + i * 16, 8, '#ffffff', 'right', '', 0); });
  text(g, 'TWO PLAYERS', VW / 2, 190, 8, '#ff98b4');
  controlsHint().forEach((s, i) => text(g, s, VW / 2, 208 + i * 14, 8, '#fff6e6', 'center', '', 0));
  text(g, 'WITH TWO CONTROLLERS, EACH PLAYER USES ONE', VW / 2, 244, 8, '#8a7c98', 'center', '', 0);
  backChip();
}

function trophy(x: number, y: number, s = 1, col = '#ffd23a') {
  g.fillStyle = INK; g.fillRect(x - 13 * s, y - 16 * s, 26 * s, 18 * s); g.fillRect(x - 5 * s, y, 10 * s, 10 * s); g.fillRect(x - 10 * s, y + 8 * s, 20 * s, 6 * s);
  g.fillStyle = col; g.fillRect(x - 11 * s, y - 14 * s, 22 * s, 14 * s); g.fillRect(x - 3 * s, y, 6 * s, 9 * s); g.fillRect(x - 8 * s, y + 9 * s, 16 * s, 4 * s);
  g.fillStyle = '#fff6a0'; g.fillRect(x - 8 * s, y - 12 * s, 3 * s, 8 * s);
  g.strokeStyle = INK; g.lineWidth = 2 * s; g.beginPath(); g.arc(x - 12 * s, y - 8 * s, 5 * s, Math.PI * 0.5, Math.PI * 1.5); g.stroke(); g.beginPath(); g.arc(x + 12 * s, y - 8 * s, 5 * s, -Math.PI * 0.5, Math.PI * 0.5); g.stroke();
}
function drawCup() {
  bg(2, 8); dim(0.75);
  text(g, 'THE CHALK CUP', VW / 2, 16, 16, '#ffd23a');
  const run = prog.cup;
  // the ladder: five rungs, trophy at the top
  const x0 = 76;
  trophy(x0, 46, 1.1, cupNote === 'CHAMPIONS' ? (Math.floor(t * 6) % 2 ? '#ffffff' : '#ffd23a') : '#ffd23a');
  CUP.forEach((rd, i) => {
    const y = 200 - i * 30;
    const done = run ? i < run.round : cupNote === 'CHAMPIONS';
    const now = run && i === run.round;
    panel(x0 - 58, y - 10, 116, 20, now ? '#ffd23a' : done ? '#3cc35a' : '#2d2139');
    text(g, rd.name, x0, y, 8, now ? INK : '#ffffff', 'center', now ? '' : INK, 2);
    if (now) face(run!.starter, x0 + 62, y - 10, 26, 20);
  });
  panel(160, 40, 330, 166, '#2d2139');
  if (run) {
    const rd = CUP[run.round];
    text(g, `${TEAMS[run.team].name.toUpperCase()} CUP RUN`, 325, 54, 8, TEAMS[run.team].light);
    text(g, rd.name, 325, 74, 16, '#ffd23a');
    text(g, `${STAGES[rd.stage].name.toUpperCase()}, ${rd.night ? 'NIGHT' : 'DAY'}, ${LEVELS[rd.diff]}`, 325, 96, 8);
    wrap(rd.twist, 325, 114, 300, '#cbbdd6', 'center');
    // rivals
    const rival = 1 - run.team;
    const ids = lineup(rival, [], rd.mystery ? CHARS.find(c => c.team === rival && c.hidden)!.id : undefined);
    text(g, 'RIVALS: ' + TEAMS[rival].name.toUpperCase(), 325, 140, 8, TEAMS[rival].light);
    ids.forEach((id, i) => {
      const x = 270 + i * 40;
      if (rd.mystery && charById(id).hidden && !unlocked(id)) { panel(x, 150, 26, 20, '#1a1020'); text(g, '?', x + 13, 160, 16, '#ff98b4'); }
      else face(id, x, 150, 26, 20);
    });
    text(g, `TRIES LEFT: ${run.continues}`, 325, 190, 8, run.continues ? '#fff6e6' : '#ff8a7a');
  } else {
    text(g, cupNote === 'CHAMPIONS' ? 'CHAMPIONS!' : cupNote === 'CUP OVER' ? 'CUP OVER' : 'FIVE ROUNDS TO GLORY', 325, 70, 16, cupNote === 'CUP OVER' ? '#ff8a7a' : '#ffd23a');
    wrap(cupNote === 'CHAMPIONS' ? 'You won the Chalk Cup! Check the sticker book for what you unlocked.' : 'Beat the rivals on every court, from the school yard to a night final on the pier. You get 3 tries if you lose a round. Win to unlock new players and kits.', 325, 100, 300, '#fff6e6', 'center');
    text(g, `CUPS WON: ${prog.cupWins[0] + prog.cupWins[1]}`, 325, 176, 8, '#cbbdd6');
  }
  if (cupNote && run) text(g, cupNote, 325, 212, 8, cupNote.startsWith('LOST') ? '#ff8a7a' : '#9cf08a');
  const rows = cupRows();
  drawList(rows, CUP_Y.slice(0, rows.length), 260);
  backChip();
}

function drawMinis() {
  bg(0, 8); dim(0.75);
  text(g, 'MINI-GAMES', VW / 2, 18, 16, '#ffd23a');
  const ys = spread(4, 92, 46);
  MINIS.forEach((mn, i) => {
    const y = ys[i], on = row === i;
    panel(56, y - 24, 400, 40, on ? '#3d2c4c' : '#2d2139');
    if (on) { g.strokeStyle = '#ffd23a'; g.lineWidth = 2; g.strokeRect(55, y - 25, 402, 42); }
    text(g, mn.name, 68, y - 14, 8, on ? '#ffd23a' : '#ffffff', 'left');
    text(g, 'BEST ' + prog.mini[mn.key], 444, y - 14, 8, '#9cf08a', 'right', '', 0);
    wrap(mn.blurb, 68, y - 1, 370, '#cbbdd6');
  });
  text(g, (row === 3 ? '> ' : '') + 'BACK', VW / 2, ys[3], 8, row === 3 ? '#ffd23a' : '#fff6e6');
  backChip();
}

function stickerIcon(id: string, icon: string, x: number, y: number, col: string) {
  g.fillStyle = col;
  const R = (a: number, b: number, w: number, h: number) => g.fillRect(x + a, y + b, w, h);
  switch (icon) {
    case 'trophy': trophy(x, y + 2, 0.55, col); return;
    case 'cup': trophy(x, y + 2, 0.6, col); return;
    case 'star': case 'chalkstar': { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 4 : 10; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); return; }
    case 'fire': g.beginPath(); g.moveTo(x, y - 10); g.quadraticCurveTo(x + 10, y, x + 6, y + 8); g.lineTo(x - 6, y + 8); g.quadraticCurveTo(x - 10, y, x, y - 10); g.fill(); g.fillStyle = '#ffd23a'; R(-2, 0, 4, 7); return;
    case 'moon': g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = '#2d2139'; g.beginPath(); g.arc(x + 5, y - 3, 8, 0, 7); g.fill(); return;
    case 'drop': g.beginPath(); g.moveTo(x, y - 10); g.quadraticCurveTo(x + 9, y + 2, x, y + 8); g.quadraticCurveTo(x - 9, y + 2, x, y - 10); g.fill(); return;
    case 'coin': g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); text(g, '$', x, y + 1, 8, INK, 'center', '', 0); return;
    case 'clock': g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = INK; R(-1, -6, 2, 7); R(0, -1, 5, 2); return;
    case 'hand': case 'wall': case 'oop': case 'wing': case 'target': case 'medal': case 'skull': case 'map': case 'windy': case 'arrow':
    default: {
      const txt: Record<string, string> = { hand: 'STL', wall: 'BLK', oop: 'OOP', wing: 'FLY', target: '3PT', medal: 'MVP', skull: 'HRD', map: 'x3', windy: 'WND', arrow: 'UP', ten: '+10', two: '2P', vs: 'VS', cards: '10', seven: '7' };
      g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill();
      text(g, txt[icon] || '?', x, y + 1, 8, INK, 'center', '', 0);
    }
  }
}
function drawStickers() {
  bg(1, 6); dim(0.8);
  text(g, 'STICKER BOOK', VW / 2, 10, 8, '#ffd23a');
  ['STICKERS', 'RECORDS & UNLOCKS'].forEach((s, i) => { panel(i ? VW / 2 + 4 : 70, 22, VW / 2 - 74, 12, stickerTab === i ? '#ffd23a' : '#2d2139'); text(g, s, (i ? VW / 2 + 4 : 70) + (VW / 2 - 74) / 2, 28, 8, stickerTab === i ? INK : '#cbbdd6', 'center', '', 0); });
  if (stickerTab === 0) {
    STICKERS.forEach((s, i) => {
      const c = i % 6, r = Math.floor(i / 6), x = 20 + c * 80, y = 42 + r * 50;
      const have = prog.stickers.includes(s.id), on = i === row;
      panel(x, y, 72, 44, have ? '#fff6e6' : '#2d2139');
      if (on) { g.strokeStyle = '#ffd23a'; g.lineWidth = 2; g.strokeRect(x - 3, y - 3, 78, 50); }
      if (have) stickerIcon(s.id, s.icon, x + 36, y + 18, s.colour);
      else text(g, '?', x + 36, y + 18, 16, '#4a3a5a', 'center', '', 0);
      text(g, String(i + 1), x + 6, y + 37, 8, have ? '#8a7c98' : '#4a3a5a', 'left', '', 0);
    });
    const s = STICKERS[row], have = prog.stickers.includes(s.id);
    panel(20, 246, 472, 36, '#2d2139');
    text(g, have ? s.name : '???', VW / 2, 256, 8, have ? s.colour : '#8a7c98');
    text(g, s.desc.toUpperCase(), VW / 2, 272, 8, '#fff6e6', 'center', '', 0);
  } else {
    const r = prog.records;
    const L: [string, string][] = [
      ['MATCHES PLAYED', String(prog.games)], ['WINS', String(prog.wins)], ['BEST WIN STREAK', String(r.bestStreak)], ['BIGGEST WIN', r.biggestWin ? `BY ${r.biggestWin}` : '-'],
      ['TOP SCORER', r.mostPts ? `${r.mostPts} ${r.mostPtsBy.toUpperCase()}` : '-'], ['MOST TEAM STEALS', String(r.mostSteals)], ['MOST TEAM DUNKS', String(r.mostDunks)],
      ['3-POINT BEST', String(prog.mini.three)], ['DUNK CONTEST BEST', String(prog.mini.dunk)], ['AROUND THE CHALK BEST', String(prog.mini.around)],
    ];
    L.forEach(([a, b], i) => { text(g, a, 30, 48 + i * 13, 8, '#cbbdd6', 'left', '', 0); text(g, b, 250, 48 + i * 13, 8, '#ffffff', 'right', '', 0); });
    text(g, 'UNLOCKS', 380, 48, 8, '#ffd23a');
    UNLOCKS.forEach((u, i) => {
      const have = u.has();
      text(g, (have ? '* ' : '  ') + u.name, 270, 66 + i * 30, 8, have ? '#9cf08a' : '#8a7c98', 'left', '', 0);
      text(g, have ? 'UNLOCKED' : u.how.toUpperCase(), 284, 78 + i * 30, 8, have ? '#cbbdd6' : '#6a5c78', 'left', '', 0);
    });
  }
  text(g, usingTouch ? '' : padNames() ? 'A: SWITCH PAGE' : 'K: SWITCH PAGE', VW - 8, 10, 8, '#8a7c98', 'right', '', 0);
  backChip();
}

const OPT_HINT: Record<string, string> = {
  'CATCH-UP HELP': 'GIVES THE TEAM 5+ POINTS DOWN MORE TURBO AND SUPER',
  'AUTO SWITCH': 'ON DEFENCE YOU CONTROL WHOEVER IS NEAREST THE BALL',
  'TOUCH BUTTONS': 'DRAG THE TOUCH BUTTONS TO WHERE YOUR THUMBS REST',
  'SCREEN SIZE': 'SHRINK THE PICTURE IF YOUR TV CUTS OFF THE EDGES',
};
// ------------------------------------------------------------------ touch button layout
const TE_BTNS = [{ label: 'SMALLER', x: 156, w: 84 }, { label: 'BIGGER', x: 256, w: 84 }, { label: 'RESET', x: 356, w: 84 }, { label: 'DONE', x: 256, w: 120, y: 150 }];
function touchEditInput() {
  const tap = takeTouchTap();
  let hit = -1;
  const pt = tap ? (() => { const r = cv.getBoundingClientRect(); return { x: (tap.x - r.left) / r.width * VW, y: (tap.y - r.top) / r.height * VH }; })() : clickAt;
  if (pt) TE_BTNS.forEach((b, i) => { if (Math.abs(pt.x - b.x) < b.w / 2 && Math.abs(pt.y - (b.y ?? 116)) < 12) hit = i; });
  if (hit === 0 || hit === 1) { touchLayout.size = Math.max(0.75, Math.min(1.5, +(touchLayout.size + (hit ? 0.125 : -0.125)).toFixed(3))); saveTouchLayout(); resetLayoutView(); sfx('menu'); }
  if (hit === 2) { resetTouchLayout(); sfx('menu'); }
  if (hit === 3 || back()) { saveTouchLayout(); setTouchEdit(false); screen = 'options'; row = optionRows().findIndex(r => r.label === 'TOUCH BUTTONS'); sfx('ok'); }
}
function resetLayoutView() { const p = touchLayout.pos; touchLayout.pos = { ...p }; setTouchEdit(true); window.dispatchEvent(new Event('resize')); }
function drawTouchEdit() {
  bg(0, 8); dim(0.8);
  text(g, 'TOUCH BUTTONS', VW / 2, 24, 16, '#ffd23a');
  text(g, 'DRAG EACH BUTTON TO WHERE YOUR THUMB RESTS', VW / 2, 54, 8, '#cbbdd6', 'center', '', 0);
  text(g, 'THE STICK APPEARS WHEREVER YOUR LEFT THUMB TOUCHES', VW / 2, 68, 8, '#cbbdd6', 'center', '', 0);
  text(g, `SIZE ${Math.round(touchLayout.size * 100)}%`, VW / 2, 92, 8, '#ffffff', 'center', '', 0);
  TE_BTNS.forEach(b => { const y = b.y ?? 116; panel(b.x - b.w / 2, y - 10, b.w, 20, b.label === 'DONE' ? '#3cc35a' : '#3d2c4c'); text(g, b.label, b.x, y, 8, '#ffffff', 'center', '', 0); });
}

function drawStats(m: Match, title: string) {
  dim(0.6);
  panel(28, 44, 456, 214, 'rgba(45,33,57,0.95)');
  text(g, title, VW / 2, 58, 16, '#ffd23a');
  text(g, `${TEAMS[0].short} ${m.score[0]} - ${m.score[1]} ${TEAMS[1].short}`, VW / 2, 77, 8);
  const cols = ['PTS', 'AST', 'REB', 'STL', 'BLK'];
  cols.forEach((c, i) => text(g, c, 250 + i * 46, 93, 8, '#8a7c98', 'center', '', 0));
  m.players.forEach((p, i) => {
    const y = 107 + i * 15 + (p.team ? 5 : 0);
    face(p.def.id, 44, y - 7, 18, 14);
    const ci = m.ctl.indexOf(p);
    text(g, p.def.name.toUpperCase() + (ci >= 0 && !m.demo ? ` P${ci + 1}` : ''), 70, y, 8, TEAMS[p.team].light, 'left', '', 0);
    [p.st.pts, p.st.ast, p.st.reb, p.st.stl, p.st.blk].forEach((v, k) => text(g, String(v), 250 + k * 46, y, 8, '#ffffff', 'center', '', 0));
  });
  if (screen === 'half' && Math.floor(t * 2) % 2) text(g, usingTouch ? 'TAP TO CARRY ON' : 'PRESS SHOOT TO CARRY ON', VW / 2, 226, 8, '#cbbdd6', 'center', '', 0);
}

function drawResults() {
  const m = match!;
  if (m.mode !== 'match') {
    dim(0.45);
    panel(VW / 2 - 150, 58, 300, 190, 'rgba(45,33,57,0.94)');
    const mn = MINIS[miniIdx];
    text(g, mn.name, VW / 2, 76, 8, '#cbbdd6');
    text(g, String(m.mini.score), VW / 2, 110, 32, '#ffd23a', 'center', INK, 10);
    text(g, newBest ? 'NEW BEST!' : `BEST ${prog.mini[mn.key]}`, VW / 2, 142, 8, newBest ? '#9cf08a' : '#fff6e6');
    if (mn.key === 'around') text(g, `${m.mini.spot} OF 7 SPOTS`, VW / 2, 158, 8);
    newsList(178);
  } else {
    const w = m.winner;
    const versus = !!m.s.versus && (m.s.players || 1) >= 2;
    drawStats(m, versus ? `P${m.ctlTeam.indexOf(w) + 1} WINS!` : w === m.s.team ? 'YOU WIN!' : 'YOU LOSE');
    if (potm) {
      face(potm.def.id, 44, 206, 26, 20);
      text(g, 'PLAYER OF THE MATCH', 76, 210, 8, '#ffd23a', 'left', '', 0);
      text(g, potm.def.name.toUpperCase(), 76, 224, 8, potm.def.colour, 'left');
    }
    newsList(206, 360);
  }
  const opts = resultOpts();
  opts.forEach((o, i) => text(g, (resultRow === i ? '> ' : '  ') + o.label, opts.length === 1 ? VW / 2 : VW / 2 + (i ? 90 : -90), 273, 8, resultRow === i ? '#ffd23a' : '#fff6e6'));
}
function newsList(y: number, x = VW / 2) {
  const lines = [...fresh_.stickers.map(id => 'STICKER: ' + STICKERS.find(s => s.id === id)!.name), ...fresh_.unlocks.map(id => 'UNLOCKED: ' + UNLOCKS.find(u => u.id === id)!.name)];
  if (ctx === 'cup' && cupNote) lines.unshift(cupNote === 'CHAMPIONS' ? 'CHALK CUP CHAMPIONS!' : cupNote);
  const shown = lines.length > 4 ? [...lines.slice(0, 3), `+${lines.length - 3} MORE IN THE STICKER BOOK`] : lines;
  shown.forEach((s, i) => text(g, s, x, y + i * 12, 8, s.startsWith('UNLOCKED') || s.startsWith('CHALK') ? '#9cf08a' : s.startsWith('+') ? '#cbbdd6' : '#ffd23a', 'center', '', 0));
}

// ------------------------------------------------------------------ boot
(async () => {
  requestAnimationFrame(frame);
  try { await (document as any).fonts?.load('8px "Press Start 2P"'); } catch { }
  await loadAssets();
  checkUnlocks(); fresh_.unlocks.length = 0;
  screen = 'title';
  void BALLS; void SHEETS;
})();
