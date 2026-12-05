// The match simulation: players, ball, rules, AI. No drawing here.
import { CHARS, CharDef, SHEETS, AnimName, StageMeta, Hazard, charById, sheetFor } from './assets';
import { sfx } from './audio';
import './pfx.js'; // pixelfx effects (MIT, github.com/patch-gg/pixelfx): sets window.PFX
declare const PFX: { add(id: string, x: number, y: number, o?: object): unknown; step(dt: number): void; drawCtx(g: CanvasRenderingContext2D, w: number, h: number, cx: number, cy: number, s?: number): void; clear(): void };
import type { Pad } from './input';

export const GRAV = 620;
const RIM_Z = 77;
import { CHALLENGES, Challenge, Trick } from './extras';
export type ActKind = 'shoot' | 'dunk' | 'special' | 'pass' | 'steal' | 'block' | 'fall' | 'celebrate' | 'shove';
const ACT: Record<ActKind, number[]> = {
  shoot: [0.1, 0.08, 0.1, 0.12, 0.22],
  dunk: [0.12, 0.14, 0.18, 0.14, 0.28],
  special: [0.25, 0.2, 0.25, 0.25],
  pass: [0.07, 0.07, 0.14],
  steal: [0.06, 0.14, 0.16],
  block: [0.08, 0.2, 0.32],
  fall: [0.15, 0.5, 0.5, 0.22],
  celebrate: [0.15, 0.15, 0.2, 0.25],
  shove: [0.06, 0.12, 0.2],
};
const ACT_ANIM: Record<ActKind, AnimName> = { shoot: 'shoot', dunk: 'dunk', special: 'special', pass: 'pass', steal: 'steal', block: 'block', fall: 'fall', celebrate: 'celebrate', shove: 'shove' };

export interface Action { kind: ActKind; t: number; frame: number; data: any }
export interface Player {
  def: CharDef; team: number; idx: number;
  x: number; y: number; z: number; vx: number; vy: number;
  facing: number; anim: AnimName; animT: number; frame: number;
  act: Action | null; energy: number; cool: number; noGrab: number;
  inHaz: Hazard | null; spot: number; think: number; aiTarget: { x: number; y: number } | null;
  dizzy: number; flash: number;
  turbo: number; turboOn: boolean; aiTurbo: boolean; hot: boolean; streak: number;
  skid: number; catchT: number; lastFacing: number; stepT: number;
  sheet: string; st: Stats; buff: string | null; buffT: number;
  scale?: number; spdK?: number; lvl?: number; screened?: number;
}
export interface Stats { pts: number; ast: number; reb: number; stl: number; blk: number; dnk: number; thr: number }
export type Mode = 'match' | 'three' | 'dunk' | 'around';
export interface Star { x: number; y: number; kind: 'turbo' | 'super' | 'grab' | 'aim'; t: number }
export const STAR_INFO = { turbo: { name: 'TURBO STAR', colour: '#5cc0ff', letter: 'T' }, super: { name: 'SUPER STAR', colour: '#ffd23a', letter: 'S' }, grab: { name: 'STICKY STAR', colour: '#3cc35a', letter: 'G' }, aim: { name: 'AIM STAR', colour: '#ff98b4', letter: 'A' } };
const COMBOS: Record<string, [string, string]> = {
  'bramble+pip': ['HOP AND PRICKLE', 'spin'], 'moss+pip': ['TUNNEL HOP', 'flip'], 'bramble+moss': ['BURROW BOUNCE', 'high'],
  'juno+rafi': ['RAINBOW RISE', 'high'], 'juno+tess': ['STAR SKETCH', 'spin'], 'rafi+tess': ['SKY STARS', 'flip'],
  'fen+pip': ['FOX HOP', 'flip'], 'bramble+fen': ['BRUSH AND BRISTLE', 'spin'], 'fen+moss': ['DEN DROP', 'high'],
  'juno+ziggy': ['ZAP SKETCH', 'spin'], 'rafi+ziggy': ['THUNDER HOOK', 'high'], 'tess+ziggy': ['STAR STRIKE', 'flip'],
};
export function comboOf(a: string, b: string) { return COMBOS[[a, b].sort().join('+')] || ['TEAM COMBO', 'spin']; }
export interface Shot {
  from: { x: number; y: number; z: number }; to: { x: number; y: number; z: number };
  t: number; T: number; apex: number; made: boolean; pts: number; shooter: Player; special: string | null; kind: 'jump' | 'dunk' | 'special';
  missOff: number; oop?: Player | null; timing?: number;
}
export interface Ball {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  holder: Player | null; state: 'held' | 'loose' | 'shot' | 'pass' | 'through' | 'dead';
  shot: Shot | null; pass: { from: Player; to: Player; speed: number; rolled: Set<Player>; oop?: boolean } | null;
  lastTeam: number; spin: number; hidden?: boolean;
}
export interface Pop { text: string; t: number; colour: string; big: boolean }
export interface Particle { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; kind: string; colour: string; size: number; text?: string }
export interface Settings {
  team: number; stage: number; minutes: number; diff: number; night?: boolean; starter?: number;
  mode?: Mode; lineups?: [string[], string[]]; kits?: [number, number]; players?: number; versus?: boolean;
  catchup?: boolean; pickups?: boolean; starRate?: number; ball?: number;
  autoSwitch?: boolean;   // on defence, always control the teammate nearest the ball
  tricks?: [Trick, Trick]; names?: [string, string]; nameColours?: [string, string];
  target?: number;         // first to this many points wins (King of the Court)
  twist?: string;          // daily challenge twist
  levels?: Record<string, number>; levelTeams?: number[];
  challenges?: boolean; trail?: string; celeb?: string; look?: string;
}
export interface Mini { score: number; rack: number; ball: number; spot: number; attempt: number; cards: number[] | null; cardsT: number; feedT: number; attemptT: number; last: string }
export interface Burst { x: number; y: number; z: number; text: string; t: number; colour: string }
export interface Decal { kind: 'skid' | 'foot' | 'scuff'; x: number; y: number; dir: number }

export type Press = { a: boolean; b: boolean; c: boolean };
const NOPRESS: Press = { a: false, b: false, c: false };
const NOPAD: Pad = { x: 0, y: 0, a: false, b: false, c: false, t: false, start: false, back: false, pause: false, up: false, down: false, left: false, right: false };
const DIFF = [ // AI strength: easy, normal, hard
  { shot: 0.72, steal: 0.3, block: 0.2, react: 0.45, help: 1.45, shove: 0.06, myStealK: 1.25, contest: 0.85 },
  { shot: 0.88, steal: 0.5, block: 0.38, react: 0.32, help: 1.32, shove: 0.15, myStealK: 1.12, contest: 0.78 },
  { shot: 1.05, steal: 0.95, block: 0.7, react: 0.18, help: 1.12, shove: 0.4, myStealK: 0.95, contest: 0.65 },
];

export class Match {
  st: StageMeta; s: Settings; d: typeof DIFF[0];
  x0: number; y0: number; x1: number; y1: number; cy: number;
  players: Player[] = []; ball: Ball;
  score = [0, 0]; clock: number; shotClock = 15; possession = 0;
  ctl: Player[] = []; ctlTeam: number[] = []; humanTeam: number;
  get human() { return this.ctl[0]; }
  set human(p: Player) { this.ctl[0] = p; }
  mode: Mode; half = false; halfDone = false; total: number;
  wind = 0; windTo = 0; windT = 0; windy = false;
  stars: Star[] = []; starT = 9; starsGot = [0, 0];
  boost = [false, false]; deficit = [0, 0];
  lastPass: { from: Player; to: Player; t: number } | null = null; reboundable = false;
  flags = new Set<string>(); golden = false;
  mini: Mini = { score: 0, rack: 0, ball: 0, spot: 0, attempt: 0, cards: null, cardsT: 0, feedT: 0, attemptT: 10, last: '' };
  spots: { x: number; y: number }[] = []; ballSkin = 0;
  pops: Pop[] = []; parts: Particle[] = []; shake = 0; slow = 0; flash = 0; rimShake = [0, 0];
  phase: 'intro' | 'play' | 'dead' | 'over' = 'intro'; phaseT = 0; overtime = false; winner = -1;
  deadNext: (() => void) | null = null;
  banner: { text: string; sub: string; t: number; colour: string; face?: string; team?: number } | null = null;
  freeze = 0; cheer = 0; zoom = 0; zoomAt = { x: 0, y: 0, z: 0 }; bursts: Burst[] = []; decals: Decal[] = []; net = [{ s: 0, t: 0 }, { s: 0, t: 0 }];
  time = 0; events: string[] = []; demo = false;
  // round 2: hype & frenzy, crowd challenges, 4-point circle, play calls, highlights
  hype = [0, 0]; frenzy = [0, 0];
  chal: { c: Challenge; t: number; team: number } | null = null; chalT = 18; chalDone = 0;
  four: { x: number; y: number; t: number; team: number } | null = null; fourT = 24;
  play: ({ kind: 'cut' | 'screen' | 'clear'; t: number; who: Player | null } | null)[] = [null, null];
  twinT = 8; coins = 0;
  hl: { value: number; caption: string; colour: string }[] = [];

  constructor(st: StageMeta, s: Settings) {
    this.st = st; this.s = s; this.d = DIFF[s.diff];
    [this.x0, this.y0, this.x1, this.y1] = st.court;
    this.cy = (this.y0 + this.y1) / 2;
    this.mode = s.mode || 'match';
    this.clock = this.total = this.mode === 'three' ? 60 : this.mode === 'around' ? 45 : this.mode === 'dunk' ? 0 : s.minutes * 60;
    this.humanTeam = s.team;
    this.windy = st.id === 'rooftop' && this.mode === 'match';
    this.ballSkin = s.ball || 0;
    const base = (t: number) => CHARS.filter(c => c.team === t && !c.hidden).map(c => c.id);
    const lineups = s.lineups || [base(0), base(1)];
    const kits = s.kits || [0, 0];
    const add = (id: string, idx: number, team: number) => {
      const def = charById(id);
      this.players.push({
        def, team, idx, x: 0, y: 0, z: 0, vx: 0, vy: 0, facing: team === 0 ? 1 : -1,
        anim: 'idle', animT: 0, frame: 0, act: null, energy: 30, cool: 0, noGrab: 0, inHaz: null, spot: idx, think: 0, aiTarget: null,
        dizzy: 0, flash: 0, turbo: 100, turboOn: false, aiTurbo: false, hot: false, streak: 0, skid: 0, catchT: 0, lastFacing: team === 0 ? 1 : -1, stepT: 0,
        sheet: sheetFor(id, kits[team]), st: { pts: 0, ast: 0, reb: 0, stl: 0, blk: 0, dnk: 0, thr: 0 }, buff: null, buffT: 0,
      });
    };
    this.ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, holder: null, state: 'dead', shot: null, pass: null, lastTeam: 0, spin: 0 };
    if (this.mode !== 'match') {
      // mini-games: one player, attacking the right-hand hoop
      add(lineups[s.team][0], 0, 0);
      this.humanTeam = 0; this.ctl = [this.players[0]]; this.ctlTeam = [0];
      this.setupMini();
      return;
    }
    for (const t of [0, 1]) lineups[t].slice(0, 3).forEach((id, i) => add(id, i, t));
    for (const p of this.players) {
      const tr = s.tricks?.[p.team] || 'none';
      if (tr === 'giants') { p.scale = 1.3; p.spdK = 0.9; }
      if (tr === 'speed') p.spdK = 1.18;
      if (s.levels && s.levelTeams?.includes(p.team)) p.lvl = s.levels[p.def.id] || 0;
    }
    const find = (t: number, i: number) => this.players.find(p => p.team === t && p.idx === i)!;
    this.ctl = [find(s.team, 0)]; this.ctlTeam = [s.team];
    if ((s.players || 1) >= 2) {
      const t2 = s.versus ? 1 - s.team : s.team;
      this.ctl.push(find(t2, s.versus ? 0 : 1)); this.ctlTeam.push(t2);
    }
    this.tipOff();
  }
  isCtl(p: Player) { return !this.demo && this.ctl.includes(p); }
  hum(p: Player) { return this.ctlTeam.includes(p.team); }
  soloIdx(team: number) { const ix = this.ctlTeam.map((t, i) => (t === team ? i : -1)).filter(i => i >= 0); return ix.length === 1 ? ix[0] : -1; }
  gain(p: Player, n: number) {
    if (this.boost[p.team]) n *= 1.4;
    const was = p.energy; p.energy = Math.min(100, p.energy + n);
    if (n >= 8 && this.mode === 'match') this.addP({ x: p.x, y: p.y, z: 70, vz: 30, life: 0.8, kind: 'txt', colour: '#ffd23a', size: 8, text: '+' + Math.round(n) });
    if (was < 100 && p.energy >= 100 && this.hum(p)) sfx('ready');
  }
  meter() { const u = (this.time * 1.7) % 2; return u < 1 ? u : 2 - u; }

  dir(team: number) { return team === 0 ? 1 : -1; }
  rim(team: number) { const s = this.dir(team); return { x: s > 0 ? this.x1 - 28 : this.x0 + 28, y: this.cy, z: RIM_Z }; }
  teamOf(t: number) { return this.players.filter(p => p.team === t); }
  pop(text: string, colour = '#ffd23a', big = true) { this.pops.push({ text, t: 0, colour, big }); }
  burst(x: number, y: number, z: number, text: string, colour = '#ffd23a') { this.bursts.push({ x, y, z, text, t: 0, colour }); }
  decal(kind: Decal['kind'], x: number, y: number, dir = 1) { if (this.decals.length < 200) this.decals.push({ kind, x, y, dir }); }

  tipOff() {
    const cx = (this.x0 + this.x1) / 2;
    for (const p of this.players) {
      const s = this.dir(p.team);
      const off = [[-28, 0], [-90, -60], [-90, 62]][p.idx];
      p.x = cx + off[0] * s; p.y = this.cy + off[1]; p.z = 0; p.vx = p.vy = 0; p.act = null; p.facing = s;
    }
    const b = this.ball;
    b.holder = null; b.x = cx; b.y = this.cy; b.z = 70; b.vx = b.vy = 0; b.vz = 180; b.state = 'dead'; b.shot = null; b.pass = null; b.lastTeam = -1;
    this.phase = 'intro'; this.phaseT = 0;
  }

  // ------------------------------------------------------------ main step
  step(dt: number, pads: Pad[], presses: Press[]) {
    if (this.freeze > 0) { this.freeze -= dt; if (this.banner) this.banner.t += dt; this.time += dt * 0.2; return; }
    if (this.slow > 0) { this.slow -= dt; dt *= 0.4; }
    PFX.step(dt);
    this.time += dt; this.phaseT += dt;
    this.cheer = Math.max(0, this.cheer - dt); this.zoom = Math.max(0, this.zoom - dt);
    for (const n of this.net) { n.s = Math.max(0, n.s - dt * 1.6); n.t += dt; }
    for (const b of this.bursts) b.t += dt;
    this.bursts = this.bursts.filter(b => b.t < 0.6);
    this.shake = Math.max(0, this.shake - dt * 30);
    this.rimShake = this.rimShake.map(v => Math.max(0, v - dt));
    this.flash = Math.max(0, this.flash - dt * 3);
    if (this.mode !== 'match') return this.stepMini(dt, pads, presses);
    if (this.phase === 'intro') {
      if (this.phaseT > 1.2) { this.phase = 'play'; this.ball.state = 'loose'; sfx('whistle'); this.pop('TIP OFF!'); }
      else { this.animate(dt); this.updateFx(dt); return; }
    }
    if (this.phase === 'play' || this.phase === 'dead') {
      if (!this.overtime && this.clock > 0) {
        this.clock -= dt;
        if (this.clock <= 0) { this.clock = 0; this.events.push('time'); }
      }
      if (!this.halfDone && this.clock <= this.total / 2 && this.clock > 0 && !['shot', 'through', 'pass'].includes(this.ball.state)) {
        this.halfDone = true; this.events.push('half'); sfx('buzzer');
      }
      if (this.phase === 'play' && this.ball.state === 'held') {
        this.shotClock -= dt;
        if (this.shotClock <= 0) this.shotClockViolation();
      }
      if (this.phase === 'dead' && this.phaseT > 1.1 && this.deadNext) { const f = this.deadNext; this.deadNext = null; f(); }
      if (this.clock <= 0 && !this.overtime && !['shot', 'through'].includes(this.ball.state) && !this.deadNext) this.endOfTime();
    }
    if (this.phase === 'over') { this.animate(dt); this.updateFx(dt); this.moveAll(dt); return; }
    this.updateBoost();
    this.updateWind(dt);
    this.updateStars(dt);
    if (this.phase === 'play') this.updateRound2(dt);
    this.switchCool = Math.max(0, this.switchCool - dt);
    this.chooseHuman();
    for (const p of this.players) {
      const ci = this.demo ? -1 : this.ctl.indexOf(p);
      this.updatePlayer(p, dt, ci >= 0 ? pads[ci] || NOPAD : NOPAD, ci >= 0 ? presses[ci] || NOPRESS : NOPRESS, ci >= 0);
    }
    this.moveAll(dt);
    this.updateBall(dt);
    this.animate(dt);
    this.updateFx(dt);
    if (this.banner) { this.banner.t += dt; if (this.banner.t > (this.banner.face ? 1.5 : 1.6)) this.banner = null; }
  }

  // catch-up help: the trailing team gets more turbo, super and a steadier shot
  updateBoost() {
    for (const t of [0, 1]) {
      const behind = this.score[1 - t] - this.score[t];
      this.deficit[t] = Math.max(this.deficit[t], behind);
      const on = !!this.s.catchup && behind >= 5;
      if (on && !this.boost[t]) { this.pop('COMEBACK BOOST!', '#9cf08a', false); for (const p of this.teamOf(t)) this.sparkle(p.x, p.y, 30, '#9cf08a', 4); }
      this.boost[t] = on;
    }
  }

  updateWind(dt: number) {
    if (!this.windy) return;
    this.windT -= dt;
    if (this.windT <= 0) { this.windT = 5 + Math.random() * 5; this.windTo = (Math.random() * 2 - 1); if (Math.abs(this.windTo) < 0.25) this.windTo = 0; if (this.s.twist === 'gale') this.windTo = (Math.random() < 0.5 ? -1 : 1) * (0.85 + Math.random() * 0.15); }
    this.wind += (this.windTo - this.wind) * Math.min(1, dt * 0.8);
  }

  updateStars(dt: number) {
    if (!this.s.pickups || this.phase !== 'play') return;
    this.starT -= dt * (this.s.starRate || 1);
    if (this.starT <= 0 && this.stars.length < 2) {
      this.starT = 10 + Math.random() * 7;
      const kinds: Star['kind'][] = ['turbo', 'super', 'grab', 'aim'];
      for (let tries = 0; tries < 20; tries++) {
        const x = this.x0 + (this.x1 - this.x0) * (0.22 + Math.random() * 0.56), y = this.y0 + 24 + Math.random() * (this.y1 - this.y0 - 40);
        if (this.st.hazards.some(h => ((x - h.x) / (h.rx + 14)) ** 2 + ((y - h.y) / (h.ry + 10)) ** 2 < 1)) continue;
        this.stars.push({ x, y, kind: kinds[Math.floor(Math.random() * 4)], t: 0 }); sfx('chalk');
        break;
      }
    }
    for (const st of this.stars) st.t += dt;
    this.stars = this.stars.filter(st => {
      if (st.t > 10) { this.sparkle(st.x, st.y, 6, '#ffffff', 4); return false; }
      const p = this.players.find(q => Math.hypot(q.x - st.x, (q.y - st.y) * 1.4) < 15 && q.z < 12 && q.act?.kind !== 'fall');
      if (!p) return true;
      this.collect(p, st); return false;
    });
    for (const p of this.players) if (p.buff) { p.buffT -= dt; if (p.buffT <= 0) p.buff = null; }
  }
  collect(p: Player, st: Star) {
    const info = STAR_INFO[st.kind];
    sfx('sparkle'); this.sparkle(st.x, st.y, 10, info.colour, 12); PFX.add('pickups/collect-burst', st.x, st.y - 16, { palette: 'gold' });
    this.pop(info.name + '!', info.colour, false);
    if (this.hum(p)) { this.starsGot[p.team]++; if (this.starsGot[p.team] >= 3) this.flags.add('stars'); }
    if (st.kind === 'super') this.gain(p, 50);
    else { p.buff = st.kind; p.buffT = st.kind === 'turbo' ? 7 : 10; if (st.kind === 'turbo') p.turbo = 100; }
  }

  // ------------------------------------------------------------ round 2: hype, challenges, 4-pt circle, plays, tricks
  /** something good happened for p's team: fill hype, tick off crowd challenges */
  note(kind: string, p: Player, extra = 0) {
    if (this.mode !== 'match') return;
    const t = p.team;
    const gainH: Record<string, number> = { score: 8, dunk: 14, fly: 24, oop: 32, three: 14, super: 22, steal: 12, block: 16, assist: 6, four: 20 };
    if (!this.frenzy[t]) {
      this.hype[t] = Math.min(100, this.hype[t] + (gainH[kind] || 0) * (this.s.twist === 'hype2' ? 2 : 1));
      if (this.hype[t] >= 100) {
        this.frenzy[t] = 10; this.hype[t] = 0;
        this.banner = { text: 'CHALK FRENZY!', sub: `${this.teamName(t)}: faster, steadier, endless turbo`, t: 0, colour: '#ff98b4' };
        this.flash = 0.6; this.cheer = 3; sfx('horn'); sfx('cheer');
        if (this.hum(p)) this.flags.add('frenzy');
      }
    }
    const ch = this.chal;
    if (ch && ch.team === t && (ch.c.id === kind || (ch.c.id === 'dunk' && kind === 'fly'))) {
      this.chalDone++;
      for (const q of this.teamOf(t)) this.gain(q, 35);
      this.hype[t] = Math.min(99, this.hype[t] + 15);
      this.coins += 10; sfx('coin'); PFX.add('pickups/collect-burst', p.x, p.y - 40, { palette: 'gold' });
      this.pop('CHALLENGE DONE! +SUPER', '#9cf08a');
      this.chal = null; this.chalT = 14 + Math.random() * 10;
    }
    void extra;
  }
  teamName(t: number) { return this.s.names?.[t] || (t === 0 ? 'BURROW BUNCH' : 'CHALK GANG'); }
  scored(shooter: Player, sh: Shot) {
    const big = sh.kind === 'dunk' && shooter.act?.data?.big;
    this.note('score', shooter);
    if (sh.kind === 'dunk') this.note(big ? 'fly' : 'dunk', shooter);
    if (sh.kind === 'special') this.note('super', shooter);
    if (sh.oop) this.note('oop', shooter);
    if (sh.pts === 3 && sh.kind === 'jump') this.note('three', shooter);
    if (sh.pts === 4 && sh.kind === 'jump') { this.note('four', shooter); this.pop('FOUR POINTER!', '#ff7a20'); this.four = null; this.fourT = 26 + Math.random() * 14; this.burst(shooter.x, shooter.y, 60, 'FOUR!', '#ff7a20'); if (this.hum(shooter)) this.flags.add('four'); }
    const lp = this.lastPass;
    if (lp && lp.to === shooter && lp.from.team === shooter.team && this.time - lp.t < 4) this.note('assist', shooter);
    // score party for your team (bought in the shop)
    const ct = this.s.celeb;
    if (ct && this.s.levelTeams?.includes(shooter.team)) this.celebrate(ct, sh.to);
    // highlight value for replays
    const buzzer = !this.overtime && this.clock < 2 && this.clock >= 0;
    let v = 0, cap = '';
    if (sh.oop) { v = 5; cap = `${sh.oop.def.name.toUpperCase()} TO ${shooter.def.name.toUpperCase()}: ALLEY-OOP`; }
    else if (big) { v = 4; cap = `${shooter.def.name.toUpperCase()}: FLYING DUNK`; }
    else if (sh.kind === 'special') { v = 4; cap = `${shooter.def.name.toUpperCase()}: ${shooter.def.special.toUpperCase()}`; }
    else if (sh.pts >= 4) { v = 4; cap = `${shooter.def.name.toUpperCase()}: FOUR POINTER`; }
    else if (sh.kind === 'dunk') { v = 2; cap = `${shooter.def.name.toUpperCase()}: SLAM DUNK`; }
    else if (sh.pts === 3) { v = 2; cap = `${shooter.def.name.toUpperCase()}: THREE`; }
    if (buzzer || this.overtime) { v = Math.max(v, 5); cap = `${shooter.def.name.toUpperCase()}: ${this.overtime ? 'GOLDEN BASKET' : 'BUZZER BEATER'}`; }
    if (v) this.hl.push({ value: v, caption: cap, colour: shooter.def.colour });
  }
  celebrate(kind: string, at: { x: number; y: number; z: number }) {
    const cols = ['#ffd23a', '#ff98b4', '#5cc0ff', '#9cf08a', '#ff7a20', '#9a5ce8'];
    if (kind === 'celeb-confetti') for (const c of cols) this.sparkle(at.x - this.dir(0) * 0, at.y, at.z + 10, c, 6);
    if (kind === 'celeb-fireworks') for (const d of [-1, 1]) PFX.add('explosions/firework-burst', at.x + d * 70, at.y - 140, { seed: d + 2 });
    if (kind === 'celeb-fireworks') for (let i = 0; i < 4; i++) this.sparkle(at.x + (Math.random() - 0.5) * 160, at.y - 40 + Math.random() * 30, 130 + Math.random() * 40, cols[i % cols.length], 12);
    if (kind === 'celeb-chalk') for (const c of cols) for (let i = 0; i < 3; i++) this.dust(at.x + (Math.random() - 0.5) * 40, at.y + (Math.random() - 0.5) * 20, c);
  }
  updateRound2(dt: number) {
    for (const t of [0, 1]) {
      if (this.frenzy[t] > 0) { this.frenzy[t] = Math.max(0, this.frenzy[t] - dt); if (!this.frenzy[t]) this.pop('FRENZY OVER', '#cbbdd6', false); }
      else this.hype[t] = Math.max(0, this.hype[t] - dt * 1.2);
    }
    // crowd challenges (for the team you control; none in versus)
    if (this.s.challenges && !(this.s.versus && (this.s.players || 1) >= 2)) {
      if (this.chal) {
        this.chal.t -= dt;
        if (this.chal.t <= 0) { this.pop('CHALLENGE MISSED', '#8a7c98', false); this.chal = null; this.chalT = 16 + Math.random() * 10; }
      } else if ((this.chalT -= dt) <= 0 && this.clock > 12) {
        const c = CHALLENGES[Math.floor(Math.random() * CHALLENGES.length)];
        this.chal = { c, t: c.time, team: this.ctlTeam[0] }; sfx('ooh');
      }
    }
    // 4-point chalk circle
    const fourRate = this.s.twist === 'four' ? 0.35 : 1;
    if (this.four) { this.four.t -= dt; if (this.four.t <= 0) { this.four = null; this.fourT = (22 + Math.random() * 14) * fourRate; } }
    else if ((this.fourT -= dt) <= 0) {
      const team = Math.random() < 0.5 ? 0 : 1, r = this.rim(team), a = (Math.random() - 0.5) * 1.6;
      const c = this.clampPt({ x: r.x - this.dir(team) * Math.cos(a) * 195 * 1.18, y: r.y + Math.sin(a) * 122 * 1.05 });
      this.four = { x: c.x, y: c.y, t: 14, team };
      this.pop(`4-POINT CIRCLE: ${team === this.ctlTeam[0] ? 'YOURS' : 'THEIRS'}!`, '#ff7a20', false); sfx('chalk');
    }
    // play calls run out; the computer calls plays now and then
    for (const t of [0, 1]) {
      const pc = this.play[t];
      if (pc) { pc.t -= dt; if (pc.t <= 0 || this.ball.holder?.team !== t) this.play[t] = null; }
      else if (!this.ctlTeam.includes(t) && this.ball.holder?.team === t && Math.random() < dt * 0.12) this.callPlay(t, true);
    }
    // screens: a defender who runs into a screener is slowed for a moment
    for (const t of [0, 1]) {
      const pc = this.play[t];
      if (pc?.kind !== 'screen' || !pc.who) continue;
      for (const o of this.teamOf(1 - t)) {
        if ((o.screened || 0) <= 0 && Math.abs(o.x - pc.who.x) < 16 && Math.abs(o.y - pc.who.y) < 10) { o.screened = 0.9; this.pop('SCREENED!', '#5cc0ff', false); }
      }
    }
    for (const p of this.players) if (p.screened) p.screened = Math.max(0, p.screened - dt);
    // the twins swap places to shake off their markers
    for (const t of [0, 1]) {
      if (this.s.tricks?.[t] !== 'twins') continue;
      if ((this.twinT -= dt) > 0) continue;
      this.twinT = 7 + Math.random() * 4;
      const ids = this.teamOf(t).map(p => p.def.id);
      const twins = this.teamOf(t).filter(p => ids.filter(i => i === p.def.id).length > 1 && !p.act);
      if (twins.length === 2) {
        const [a, b] = twins; [a.x, b.x] = [b.x, a.x]; [a.y, b.y] = [b.y, a.y];
        this.puff(a.x, a.y, 6); this.puff(b.x, b.y, 6); this.pop('SWAP!', '#ff98b4', false); sfx('swipe');
      }
    }
    // turbo trails (bought in the shop) for your team
    const tr = this.s.trail;
    if (tr) for (const p of this.players) {
      if (!p.turboOn || !this.s.levelTeams?.includes(p.team) || Math.random() > 0.6) continue;
      const bx = p.x - p.facing * 10, by = p.y;
      if (tr === 'trail-fire') this.dust(bx, by, Math.random() < 0.5 ? '#ff7a20' : '#ffd23a');
      else if (tr === 'trail-stars') this.sparkle(bx, by, 14, '#ffd23a', 1);
      else this.dust(bx, by, ['#ee3b3b', '#ff7a20', '#ffd23a', '#3cc35a', '#5cc0ff', '#9a5ce8'][Math.floor(this.time * 12) % 6]);
    }
  }
  callPlay(team: number, ai = false) {
    const order: ('cut' | 'screen' | 'clear')[] = ['cut', 'screen', 'clear'];
    const cur = this.play[team];
    const kind = ai ? order[Math.floor(Math.random() * 3)] : order[cur ? (order.indexOf(cur.kind) + 1) % 3 : 0];
    const holder = this.ball.holder;
    const mates = this.teamOf(team).filter(p => p !== holder);
    let who: Player | null = null;
    if (holder && mates.length) {
      if (kind === 'cut') who = mates.sort((a, c) => Math.abs(this.rim(team).x - a.x) - Math.abs(this.rim(team).x - c.x))[0];
      if (kind === 'screen') who = mates.sort((a, c) => Math.hypot(a.x - holder.x, a.y - holder.y) - Math.hypot(c.x - holder.x, c.y - holder.y))[0];
    }
    this.play[team] = { kind, t: 7, who };
    const names = { cut: 'GIVE AND GO', screen: 'SCREEN', clear: 'CLEAR OUT' };
    this.pop('PLAY: ' + names[kind], this.ctlTeam.includes(team) ? '#b4e4ff' : '#ff8a7a', false);
    if (!ai) sfx('menu');
    if (!ai && this.ctlTeam.includes(team)) this.flags.add('play');
  }
  playSpot(p: Player): { x: number; y: number } | null {
    const pc = this.play[p.team], holder = this.ball.holder;
    if (!pc || !holder || holder === p) return null;
    const r = this.rim(p.team), s = this.dir(p.team);
    if (pc.kind === 'cut' && pc.who === p) return this.clampPt({ x: r.x - s * 36, y: r.y + (p.y < r.y ? -18 : 18) });
    if (pc.kind === 'screen' && pc.who === p) {
      const guard = this.teamOf(1 - p.team).sort((a, c) => Math.hypot(a.x - holder.x, a.y - holder.y) - Math.hypot(c.x - holder.x, c.y - holder.y))[0];
      if (guard) return this.clampPt({ x: guard.x + (guard.x - holder.x) * 0.15 + s * 4, y: guard.y + (guard.y - holder.y) * 0.15 });
    }
    if (pc.kind === 'clear') return this.clampPt({ x: r.x - s * 60, y: p.idx % 2 ? this.y0 + 14 : this.y1 - 12 });
    return null;
  }

  endOfTime() {
    sfx('buzzer');
    if (this.score[0] === this.score[1]) {
      this.overtime = true; this.golden = true; this.pop('GOLDEN BASKET!', '#ff98b4'); this.banner = { text: 'GOLDEN BASKET', sub: 'Next score wins!', t: 0, colour: '#ff98b4' };
    } else this.finish();
  }
  finish() {
    this.phase = 'over'; this.phaseT = 0;
    this.winner = this.score[0] > this.score[1] ? 0 : 1;
    for (const p of this.players) {
      p.act = null; p.vx = p.vy = 0;
      if (p.team === this.winner) this.startAct(p, 'celebrate');
    }
    const win = this.teamOf(this.winner); if (win.length) PFX.add('ui/confetti', win.reduce((a, p) => a + p.x, 0) / win.length, win.reduce((a, p) => a + p.y, 0) / win.length + 6);
    this.ball.holder = null; this.ball.state = 'dead';
    sfx('cheer');
  }

  // ------------------------------------------------------------ mini-games
  setupMini() {
    const r = this.rim(0), p = this.players[0];
    const inCourt = (x: number, y: number) => this.clampPt({ x, y });
    if (this.mode === 'three') {
      for (const a of [-55, -28, 0, 28, 55]) { const rad = a * Math.PI / 180; this.spots.push(inCourt(r.x - Math.cos(rad) * 195 * 1.06, r.y + Math.sin(rad) * 122 * 1.06)); }
    } else if (this.mode === 'around') {
      const ds = [0.5, 0.62, 0.74, 0.82, 0.74, 0.62, 0.5];
      [-70, -46, -22, 0, 22, 46, 70].forEach((a, i) => { const rad = a * Math.PI / 180; this.spots.push(inCourt(r.x - Math.cos(rad) * 195 * ds[i], r.y + Math.sin(rad) * 122 * ds[i])); });
    }
    const st = this.mode === 'dunk' ? { x: r.x - 330, y: r.y + 30 } : this.mode === 'three' ? { x: this.spots[0].x - 30, y: this.spots[0].y + 10 } : { x: this.spots[0].x - 20, y: this.spots[0].y };
    p.x = st.x; p.y = st.y; p.facing = 1;
    this.phase = 'intro'; this.phaseT = 0;
    const b = this.ball; b.hidden = true; b.state = 'dead';
  }
  placeRackBall() {
    const b = this.ball, sp = this.spots[this.mini.rack];
    b.hidden = false; b.holder = null; b.state = 'loose'; b.x = sp.x + 10; b.y = sp.y + 2; b.z = 0; b.vx = b.vy = b.vz = 0; b.lastTeam = -1;
    this.ballSkin = this.mini.ball === 4 ? 6 : this.s.ball || 0;
  }
  startAttempt() {
    const p = this.players[0], r = this.rim(0), b = this.ball;
    p.act = null; p.z = 0; p.vx = p.vy = 0; p.x = r.x - 330; p.y = r.y + 30 - 60 * (this.mini.attempt % 2); p.facing = 1; p.turbo = 100;
    this.puff(p.x, p.y, 6);
    b.hidden = false; this.grab(p); this.mini.attemptT = 10;
  }
  stepMini(dt: number, pads: Pad[], presses: Press[]) {
    const p = this.players[0], m = this.mini, b = this.ball;
    if (this.phase === 'intro') {
      if (this.phaseT > 1.4) {
        this.phase = 'play'; sfx('whistle'); this.pop('GO!');
        if (this.mode === 'three') this.placeRackBall();
        else if (this.mode === 'around') { b.hidden = false; this.grab(p); }
        else this.startAttempt();
      }
      this.animate(dt); this.updateFx(dt); return;
    }
    if (this.phase === 'over') { this.animate(dt); this.updateFx(dt); this.moveAll(dt); return; }
    if (this.mode !== 'dunk') {
      this.clock = Math.max(0, this.clock - dt);
      if (this.clock <= 0 && b.state !== 'shot') return this.miniFinish();
    } else if (!m.cards && b.holder === p && !p.act) {
      m.attemptT -= dt;
      if (m.attemptT <= 0) { this.pop('TIME!', '#ff8a7a'); m.cards = [0, 0, 0]; m.cardsT = 2; b.hidden = true; b.holder = null; b.state = 'dead'; }
    }
    if (m.cards) {
      m.cardsT -= dt;
      if (m.cardsT <= 0) {
        m.cards = null; m.attempt++;
        if (m.attempt >= 3) return this.miniFinish();
        this.startAttempt();
      }
    }
    if (m.feedT > 0) {
      m.feedT -= dt;
      if (m.feedT <= 0) {
        if (this.mode === 'three') this.placeRackBall();
        else if (this.mode === 'around') { b.hidden = false; this.grab(p); this.ballSkin = this.s.ball || 0; }
      }
    }
    const ci = this.demo ? -1 : 0;
    this.updatePlayer(p, dt, ci === 0 ? pads[0] : NOPAD, ci === 0 ? presses[0] : NOPRESS, ci === 0);
    this.moveAll(dt);
    this.updateBall(dt);
    this.animate(dt);
    this.updateFx(dt);
    if (this.banner) { this.banner.t += dt; if (this.banner.t > 1.6) this.banner = null; }
  }
  miniArrive(sh: Shot) {
    const b = this.ball, m = this.mini, to = sh.to;
    const side = 1;
    b.shot = null; b.state = 'dead'; b.hidden = true; b.holder = null;
    if (sh.made) {
      sfx(sh.kind === 'dunk' ? 'dunk' : 'swish'); this.net[side].s = 1; this.net[side].t = 0; this.cheer = 1.2;
      this.sparkle(to.x, to.y, to.z - 6, '#ffffff', 8);
    } else { sfx('rim'); this.net[side].s = 0.35; this.rimShake[side] = 0.2; }
    if (this.mode === 'three') {
      const money = m.ball === 4;
      if (sh.made) { m.score += money ? 2 : 1; this.pop(money ? 'MONEY BALL! +2' : (m.last === 'PERFECT' ? 'PERFECT! +1' : '+1'), money ? '#ffd23a' : '#9cf08a', money); }
      else this.pop(m.last === 'PERFECT' ? 'UNLUCKY!' : m.last + '!', '#ff8a7a', false);
      m.ball++;
      if (m.ball >= 5) { m.ball = 0; m.rack++; if (m.rack < 5) this.pop('NEXT RACK!', '#ffffff', false); }
      if (m.rack >= 5) return this.miniFinish();
      m.feedT = 0.3;
    } else if (this.mode === 'around') {
      const p = sh.shooter, sp = this.spots[m.spot];
      const onSpot = Math.hypot(sh.from.x - sp.x, (sh.from.y - sp.y)) < 26;
      if (sh.made && onSpot) {
        m.spot++; this.pop(m.spot >= 7 ? 'ALL SEVEN!' : `SPOT ${m.spot}!`, '#9cf08a', m.spot >= 7);
        if (m.spot >= 7) { m.score = 700 + Math.ceil(this.clock) * 10; return this.miniFinish(); }
      } else if (sh.made) this.pop('GET ON THE SPOT!', '#ffd23a', false);
      else this.pop('MISS!', '#ff8a7a', false);
      m.score = m.spot * 100;
      void p; m.feedT = 0.45;
    } else {
      // dunk contest: three judges score it
      const d = sh.shooter.act?.data || {};
      let base = 0;
      if (sh.made) {
        base = (d.big ? 6.4 : 4.6) + (d.big ? Math.min(2, Math.max(0, (d.dist - 90) / 45)) : 0)
          + (d.style === 'flip' ? 1 : d.style === 'spin' ? 0.7 : d.style === 'high' ? 0.5 : 0) + ((d.turboAt || 0) > 60 ? 0.3 : 0);
      } else base = 2.2;
      const cards = [0, 1, 2].map(() => Math.max(1, Math.min(10, Math.round(base + (Math.random() - 0.5) * 1.4))));
      m.cards = cards; m.cardsT = 2.4; m.score += cards[0] + cards[1] + cards[2];
      if (!sh.made) this.pop('NO GOOD!', '#ff8a7a');
      else { this.pop(cards.every(c => c === 10) ? 'PERFECT TENS!' : ['WOW!', 'BIG AIR!', 'WHAT A SLAM!'][Math.floor(Math.random() * 3)], '#ff7a20'); this.shake = d.big ? 10 : 6; this.sparkle(to.x, to.y, to.z, '#ffd23a', 18); this.burst(to.x, to.y, to.z, ['POW!', 'BAM!', 'WHAM!'][Math.floor(Math.random() * 3)]); if (d.big) { this.zoom = 0.55; this.zoomAt = { ...to }; } this.rimShake[side] = d.big ? 0.6 : 0.3; }
    }
  }
  miniFinish() {
    if (this.phase === 'over') return;
    this.phase = 'over'; this.phaseT = 0; this.winner = 0;
    const p = this.players[0];
    p.act = null; p.z = 0; p.vx = p.vy = 0;
    this.ball.holder = null; this.ball.state = 'dead'; this.ball.hidden = true;
    sfx('buzzer'); this.startAct(p, 'celebrate'); sfx('cheer'); this.cheer = 3; PFX.add('ui/confetti', p.x, p.y + 6);
  }

  shotClockViolation() {
    sfx('buzzer'); this.pop('SHOT CLOCK!', '#ff8a7a');
    const other = 1 - this.ball.holder!.team;
    this.giveBall(other, true);
  }

  giveBall(team: number, atSpot = false) {
    // the team gets the ball under the rim they defend, as an inbound
    const myRim = this.rim(1 - team);
    const ps = this.teamOf(team);
    const nearest = ps.reduce((a, b) => (Math.hypot(a.x - myRim.x, a.y - myRim.y) < Math.hypot(b.x - myRim.x, b.y - myRim.y) ? a : b));
    if (atSpot) { nearest.x = myRim.x + this.dir(team) * 30; nearest.y = this.cy + 40; }
    nearest.act = null; nearest.z = 0;
    this.grab(nearest);
  }

  grab(p: Player) {
    const b = this.ball;
    if (b.holder !== p && b.lastTeam !== p.team) this.shotClock = 15;
    if (b.state !== 'held' || b.holder?.team !== p.team) this.shotClock = 15;
    b.holder = p; b.state = 'held'; b.shot = null; b.pass = null; b.lastTeam = p.team; this.possession = p.team; b.hidden = false;
    p.think = 0.2 + Math.random() * 0.3;
    const k = this.soloIdx(p.team);
    if (k >= 0) this.ctl[k] = p;
  }

  aHeld = new Map<Player, number>();
  switchCool = 0;
  chooseHuman() {
    const b = this.ball;
    this.ctl.forEach((me, i) => {
      const team = this.ctlTeam[i];
      if (this.soloIdx(team) !== i) return;          // co-op: each player keeps their own character
      if (b.holder && b.holder.team === team) { this.ctl[i] = b.holder; return; }
      if (b.state === 'pass' && b.pass!.to.team === team) { this.ctl[i] = b.pass!.to; return; }
      if (me.act && me.act.kind !== 'fall') return;
      const mine = this.teamOf(team);
      const ref = b.holder ? b.holder : b;
      const d = (p: Player) => Math.hypot(p.x - ref.x, (p.y - ref.y) * 1.3);
      // auto-switch on defence: hand control to whoever is clearly nearest the ball carrier
      if (this.s.autoSwitch && this.defending(me) && !me.act && this.switchCool <= 0) {
        const best = mine.filter(p => !p.act).sort((a, c) => d(a) - d(c))[0];
        if (best && best !== me && d(best) < d(me) - 30) { this.ctl[i] = best; best.flash = 0.25; this.switchCool = 0.7; return; }
      }
      if (b.state === 'loose' || me.act?.kind === 'fall') {
        const best = mine.filter(p => !p.act).sort((a, c) => d(a) - d(c))[0];
        if (best && d(best) < d(me) - 24) this.ctl[i] = best;
      }
    });
  }
  switchHuman(i = 0) {
    const team = this.ctlTeam[i];
    if (this.soloIdx(team) !== i) return;
    const b = this.ball; const ref = b.holder ? b.holder : b;
    const mine = this.teamOf(team).filter(p => p !== this.ctl[i]);
    const d = (p: Player) => Math.hypot(p.x - ref.x, (p.y - ref.y) * 1.3);
    mine.sort((a, c) => d(a) - d(c));
    if (mine[0]) { this.ctl[i] = mine[0]; sfx('menu'); mine[0].flash = 0.4; }
  }

  // ------------------------------------------------------------ players
  speedOf(p: Player) {
    let s = 124 * p.def.speed;
    if (p.turboOn) s *= 1.45;
    if (p.hot) s *= 1.08;
    // ball carriers you control move faster than defenders so you can drive past them
    if (this.ball.holder === p) s *= this.mode === 'three' ? 0 : this.isCtl(p) ? 1.14 : 0.93;
    if (p.inHaz?.kind === 'sand') s *= 0.55;
    s *= (p.spdK || 1) * (1 + 0.015 * (p.lvl || 0)) * (this.frenzy[p.team] > 0 ? 1.06 : 1);
    if ((p.screened || 0) > 0) s *= 0.4;
    return s;
  }

  updatePlayer(p: Player, dt: number, pad: Pad, pr: Press, isHuman: boolean) {
    p.cool = Math.max(0, p.cool - dt); p.noGrab = Math.max(0, p.noGrab - dt); p.flash = Math.max(0, p.flash - dt);
    p.dizzy = Math.max(0, p.dizzy - dt);
    if (this.phase === 'play' && this.mode === 'match') p.energy = Math.min(100, p.energy + dt * (this.boost[p.team] ? 1.6 : 1.0));
    isHuman = isHuman && this.phase !== 'over';
    const wantTurbo = isHuman ? pad.t : p.aiTurbo;
    p.turboOn = !!wantTurbo && p.turbo > 1 && Math.hypot(p.vx, p.vy) > 40 && !p.act;
    const sand = p.inHaz?.kind === 'sand';
    if (p.turboOn) { if (p.buff !== 'turbo' && !this.frenzy[p.team] && (p.spdK || 1) <= 1) p.turbo = Math.max(0, p.turbo - dt * (sand ? 60 : 30)); if (Math.random() < 0.35) this.dust(p.x - p.facing * 8, p.y + 1, p.buff === 'turbo' ? '#5cc0ff' : '#ffffff'); }
    else if (!wantTurbo) p.turbo = Math.min(100, p.turbo + dt * 16 * (this.boost[p.team] ? 1.5 : 1));
    if (p.act) { this.updateAct(p, dt); return; }
    let mx = 0, my = 0;
    if (isHuman) {
      mx = pad.x; my = pad.y;
      // hold STEAL: keeps swiping while held (not when holding the ball or shoving with turbo)
      if (pad.a && !pr.a && !pad.t && this.ball.holder !== p && this.defending(p) && p.cool <= 0) {
        const h = (this.aHeld.get(p) || 0) + dt; this.aHeld.set(p, h);
        if (h > 0.3) { this.aHeld.set(p, 0); pr = { ...pr, a: true }; }
      } else this.aHeld.delete(p);
      this.humanButtons(p, pr, pad.t, pad);
    } else {
      const t = this.ai(p, dt);
      if (t) {
        const dx = t.x - p.x, dy = t.y - p.y, m = Math.hypot(dx, dy);
        if (m > 4) { mx = dx / m; my = dy / m; if (m < 18) { mx *= m / 18; my *= m / 18; } }
      }
    }
    if (p.act) return;
    const sp = this.speedOf(p);
    const tvx = mx * sp, tvy = my * sp * 0.78;
    const grip = p.inHaz?.kind === 'puddle' ? 2.2 : 14;     // puddles: you slide about
    p.vx += (tvx - p.vx) * Math.min(1, dt * grip);
    p.vy += (tvy - p.vy) * Math.min(1, dt * grip);
    if (Math.abs(mx) > 0.2) p.facing = mx > 0 ? 1 : -1;
    else if (this.ball.holder === p && !mx && !my) p.facing = this.dir(p.team);
    else if (!mx && !my && this.defending(p)) { const c = this.ball.holder || this.ball; p.facing = c.x >= p.x ? 1 : -1; }
  }

  defending(p: Player) {
    const b = this.ball;
    return (!!b.holder && b.holder.team !== p.team) || (b.state === 'pass' && !!b.pass && b.pass.to.team !== p.team);
  }
  canDunk(p: Player, turbo: boolean): 0 | 1 | 2 {
    const r = this.rim(p.team);
    const dx = Math.abs(p.x - r.x), dy = Math.abs(p.y - r.y);
    if (dx < 82 && dy < 54) return turbo && p.turbo > 10 ? 2 : 1;
    if (turbo && p.turbo > 10 && dx < 165 && dy < 74 && (r.x - p.x) * this.dir(p.team) > 0) return 2;
    return 0;
  }
  // a teammate near the rim who can go up for an alley-oop
  oopTarget(p: Player): Player | null {
    const r = this.rim(p.team), s = this.dir(p.team);
    const ok = this.teamOf(p.team).filter(q => q !== p && !q.act && (r.x - q.x) * s > 10 && Math.abs(r.x - q.x) < 150 && Math.abs(r.y - q.y) < 72
      && Math.hypot(q.x - p.x, q.y - p.y) > 50);
    ok.sort((a, c) => Math.abs(r.x - a.x) - Math.abs(r.x - c.x));
    return ok[0] || null;
  }
  humanButtons(p: Player, pr: Press, turbo = false, pad?: Pad) {
    const b = this.ball;
    const ci = this.ctl.indexOf(p);
    if (this.mode !== 'match') {
      if (b.holder !== p || !pr.b) return;
      if (this.mode === 'dunk') {
        const dk = this.canDunk(p, turbo);
        if (!dk) { this.pop('GET CLOSER!', '#ff8a7a', false); return; }
        const style = !pad ? 'spin' : pad.y < -0.5 ? 'high' : pad.y > 0.5 ? 'flip' : 'spin';
        return this.doDunk(p, dk === 2, style);
      }
      return this.doShoot(p, this.meter());
    }
    if (b.holder === p) {
      if (pr.c && p.energy >= 100) return this.doSpecial(p);
      if (pr.c) return this.callPlay(p.team);
      if (pr.b) {
        const dk = this.canDunk(p, turbo);
        if (dk) return this.doDunk(p, dk === 2);
        return this.doShoot(p);
      }
      if (pr.a && turbo) { const o = this.oopTarget(p); if (o) return this.doOop(p, o); }
      if (pr.a) { const t = this.passTarget(p); if (t) return this.doPass(p, t); }
    } else {
      if (pr.a && p.cool <= 0 && turbo && p.turbo > 5) { p.turbo = Math.max(0, p.turbo - 20); sfx('swipe'); return this.startAct(p, 'shove'); }
      if (pr.a && p.cool <= 0) return this.startAct(p, 'steal');
      if (pr.b && p.cool <= 0) { sfx('jump'); return this.startAct(p, 'block'); }
      if (pr.c) this.switchHuman(Math.max(0, ci));
    }
  }

  passTarget(p: Player): Player | null {
    const mates = this.teamOf(p.team).filter(q => q !== p && q.act?.kind !== 'fall');
    if (!mates.length) return null;
    if (this.isCtl(p)) {
      // aim with the stick if held, otherwise the most open mate nearest the rim
      const sx = Math.sign(p.vx) * (Math.abs(p.vx) > 20 ? 1 : 0), sy = Math.sign(p.vy) * (Math.abs(p.vy) > 20 ? 1 : 0);
      if (sx || sy) {
        let best: Player | null = null, bs = -1e9;
        for (const q of mates) {
          const dx = q.x - p.x, dy = q.y - p.y, m = Math.hypot(dx, dy) || 1;
          const sc = (dx * sx + dy * sy) / m;
          if (sc > bs) { bs = sc; best = q; }
        }
        return best;
      }
    }
    return mates.sort((a, b) => this.openness(b) - this.openness(a))[0];
  }
  openness(q: Player) {
    const r = this.rim(q.team);
    const dd = Math.min(...this.teamOf(1 - q.team).map(o => Math.hypot(o.x - q.x, o.y - q.y)));
    return dd - Math.hypot(q.x - r.x, q.y - r.y) * 0.25;
  }
  nearestOpp(p: Player) {
    return Math.min(...this.teamOf(1 - p.team).map(o => Math.hypot(o.x - p.x, (o.y - p.y) * 1.3)));
  }

  startAct(p: Player, kind: ActKind, data: any = {}) {
    p.act = { kind, t: 0, frame: 0, data };
    p.anim = ACT_ANIM[kind]; p.animT = 0; p.frame = 0;
    if (kind !== 'steal' && kind !== 'block') { p.vx *= 0.2; p.vy *= 0.2; }
    if (kind === 'steal') { p.vx = p.facing * 150; p.vy *= 0.3; sfx('swipe'); }
    if (kind === 'shove') { p.vx = p.facing * 180; p.vy *= 0.3; }
  }

  doShoot(p: Player, timing?: number) { this.startAct(p, 'shoot', { timing }); p.facing = this.dir(p.team); sfx('jump'); }
  doPass(p: Player, to: Player) {
    this.startAct(p, 'pass', { to }); p.facing = to.x > p.x ? 1 : -1;
  }
  doDunk(p: Player, big = false, style?: string) {
    const r = this.rim(p.team);
    p.facing = this.dir(p.team);
    const dist = Math.hypot(r.x - p.x, r.y - p.y);
    style = big ? style || ['spin', 'high', 'flip', 'spin'][Math.floor(Math.random() * 4)] : '';
    this.startAct(p, 'dunk', { sx: p.x, sy: p.y, tx: r.x - this.dir(p.team) * 30, ty: r.y + 4, big, style, scale: big ? 1.3 + dist / 260 : 1, dist, turboAt: p.turbo });
    if (big) { p.turbo = Math.max(0, p.turbo - 25); sfx('special'); } else sfx('jump');
  }
  // alley-oop: lob to a teammate who takes off for the rim and finishes in the air
  doOop(p: Player, to: Player) {
    this.startAct(p, 'pass', { to, oop: true }); p.facing = to.x > p.x ? 1 : -1;
  }
  doSpecial(p: Player) {
    p.energy = 0; p.facing = this.dir(p.team);
    this.startAct(p, 'special');
    this.slow = 0.45; this.flash = 1; sfx('special'); this.freeze = 1.0; this.cheer = 1.5;
    this.banner = { text: p.def.special, sub: p.def.name + "'s super shot!", t: 0, colour: p.def.colour, face: p.def.id, team: p.team };
  }

  updateAct(p: Player, dt: number) {
    const a = p.act!;
    a.t += dt;
    const durs = ACT[a.kind].map((d, i) => (a.data.scale && i < 3 ? d * a.data.scale : d));
    let acc = 0, f = 0;
    while (f < durs.length && a.t >= acc + durs[f]) { acc += durs[f]; f++; }
    const lifts = SHEETS.anims[ACT_ANIM[a.kind]].lift;
    if (f >= durs.length) {
      if (a.kind === 'celebrate') { a.t = 0; return; }
      p.act = null; p.z = 0; p.anim = 'idle';
      if (a.kind === 'dunk' || a.kind === 'shoot' || a.kind === 'special' || a.kind === 'block') this.puff(p.x, p.y, 4);
      return;
    }
    const entered = f !== a.frame;
    a.frame = f; p.frame = f;
    const u = (a.t - acc) / durs[f];
    const nl = lifts[Math.min(f + 1, lifts.length - 1)];
    p.z = lifts[f] + (f + 1 < lifts.length ? (nl - lifts[f]) * u : 0) * 1;
    if (a.kind === 'special') p.z *= 1.4;
    if (a.kind === 'block') p.z *= 1.3;
    if (a.kind === 'steal') { p.vx *= 0.86; }
    else if (a.kind === 'block') { p.vx *= 0.9; p.vy *= 0.9; }
    else if (a.kind === 'shove') { p.vx *= 0.85; }
    else if (a.kind === 'dunk') {
      const D = durs[0] + durs[1] + durs[2];
      const k = Math.min(1, a.t / D), e = k * k * (3 - 2 * k);
      p.x = a.data.sx + (a.data.tx - a.data.sx) * e; p.y = a.data.sy + (a.data.ty - a.data.sy) * e;
      p.vx = p.vy = 0;
      const peak = a.data.big ? 78 : 62;
      const up = Math.min(1, a.t / D);
      p.z = f < 3 ? 10 + (peak - 10) * Math.sin(Math.PI * 0.5 * up) + (a.data.big ? Math.sin(Math.PI * up) * 14 : 0) : Math.max(0, 62 - (a.t - D) * 260);
      if (a.data.big && f < 3 && Math.random() < 0.6) this.addP({ x: p.x - p.facing * 10, y: p.y, z: p.z + 30, life: 0.3, kind: 'trail', colour: '#ffffff', size: 3 });
    } else { p.vx *= 0.8; p.vy *= 0.8; }
    if (!entered) return;
    // frame events
    if (a.kind === 'shoot' && f === 3) this.releaseShot(p, 'jump');
    if (a.kind === 'special' && f === 3) this.releaseShot(p, 'special');
    if (a.kind === 'dunk' && f === 3) {
      const b = this.ball;
      if (a.data.oop && b.state === 'pass' && b.pass?.to === p) { this.grab(p); }   // the lob always meets the hands
      this.releaseShot(p, 'dunk');
    }
    if (a.kind === 'pass' && f === 1) this.releasePass(p, a.data.to, !!a.data.oop);
    if (a.kind === 'steal' && f === 1) this.trySteal(p);
    if (a.kind === 'shove' && f === 1) this.tryShove(p);
    if (a.kind === 'block' && (f === 1 || f === 2)) this.tryBlock(p);
    if (a.kind === 'fall' && f === 1) { this.puff(p.x, p.y, 6); this.shake = Math.max(this.shake, 3); }
    if (a.kind === 'celebrate' && f === 1) this.puff(p.x, p.y, 3);
  }

  fall(p: Player) {
    if (this.ball.holder === p) this.loseBall(p, p.facing * -40);
    if (p.act?.kind === 'dunk' && this.ball.state === 'pass' && this.ball.pass?.to === p) { this.ball.pass.oop = false; }
    p.act = null; p.z = 0; this.startAct(p, 'fall'); p.vx = -p.facing * 40; p.dizzy = 1.4; sfx('fall');
    p.noGrab = 1.4;
  }
  loseBall(p: Player, vx: number) {
    const b = this.ball;
    b.holder = null; b.state = 'loose'; b.vx = vx + (Math.random() - 0.5) * 60; b.vy = (Math.random() - 0.5) * 60; b.vz = 140; b.z = Math.max(b.z, 20);
    p.noGrab = 0.6;
  }

  trySteal(p: Player) {
    const b = this.ball;
    const c = b.holder;
    if (!c || c.team === p.team) return;
    const me = this.isCtl(p);
    const sticky = p.buff === 'grab';
    const dx = (c.x - p.x) * p.facing, dy = Math.abs(c.y - p.y);
    const reach = sticky ? 1.3 : 1;
    if (dx < (me ? -16 : -10) * reach || dx > (me ? 46 : 34) * reach || dy > (me ? 24 : 16) * reach) { p.cool = me ? 0.2 : 0.45; return; }
    let ch: number;
    if (me) ch = Math.min(this.isCtl(c) ? 0.6 : 0.92, (0.52 + 0.4 * p.def.steal) * (this.isCtl(c) ? 1 : this.d.myStealK));
    else { ch = 0.22 + 0.4 * p.def.steal; if (this.isCtl(c)) ch *= this.d.steal; }
    if (c.act && c.act.kind !== 'pass') ch *= me ? 0.8 : 0.5;
    if (sticky) { ch = 1; p.buff = null; }
    if (Math.random() < ch) {
      sfx('steal'); this.pop(sticky ? 'STICKY STEAL!' : 'STEAL!', '#9cf08a', false); p.st.stl++; this.note('steal', p);
      if (c.act && (c.act.kind === 'shoot' || c.act.kind === 'special' || c.act.kind === 'dunk')) { c.act = null; c.z = 0; }
      c.noGrab = 0.5;
      this.gain(p, 15);
      this.grab(p);
      if (Math.random() < 0.3) this.fall(c);
      this.sparkle(c.x, c.y, 26, '#ffffff', 6);
    } else p.cool = me ? 0.25 : 0.5;
  }

  tryShove(p: Player) {
    const me = this.isCtl(p);
    const opp = this.teamOf(1 - p.team).filter(o => {
      const dx = (o.x - p.x) * p.facing, dy = Math.abs(o.y - p.y);
      return dx > -8 && dx < (me ? 40 : 32) && dy < (me ? 22 : 16) && o.act?.kind !== 'fall';
    }).sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x));
    const o = opp[0];
    if (!o) { p.cool = 0.3; return; }
    let ch = me ? (this.isCtl(o) ? 0.55 : 0.8) : this.isCtl(o) ? this.d.shove + 0.25 : 0.5;
    if (o.act?.kind === 'dunk') ch *= 0.3;
    if (Math.random() < ch) {
      sfx('shove'); this.pop('SHOVED!', '#ff7a20', false); this.shake = Math.max(this.shake, 3);
      this.burst(o.x, o.y, 40, 'THUD!', '#ff7a20');
      const had = this.ball.holder === o;
      o.vx = p.facing * 160;
      this.fall(o);
      if (had && Math.random() < 0.5) { this.grab(p); sfx('steal'); }
      this.gain(p, 8);
    } else p.cool = 0.5;
  }

  tryBlock(p: Player) {
    const b = this.ball;
    const sh = b.shot;
    let target: Player | null = null;
    if (b.state === 'held' && b.holder && b.holder.team !== p.team && b.holder.act && (b.holder.act.kind === 'shoot' || b.holder.act.kind === 'dunk')) target = b.holder;
    if (b.state === 'shot' && sh && sh.kind !== 'special' && sh.shooter.team !== p.team && sh.t < 0.18) target = sh.shooter;
    if (!target) return;
    const tx = b.state === 'shot' ? b.x : target.x, ty = b.state === 'shot' ? b.y : target.y;
    const reachK = p.scale || 1;
    if (Math.abs(tx - p.x) > 30 * reachK || Math.abs(ty - p.y) > 18 * reachK) return;
    let ch = (0.18 + 0.5 * p.def.block) * (reachK > 1 ? 1.35 : 1);
    if (target.act?.kind === 'dunk') ch *= this.isCtl(target) ? 0.4 : 0.55;
    if (!this.isCtl(p)) ch *= this.hum(p) ? 1.1 : this.d.block * 1.2;
    else ch *= this.d.help;
    if (p.act) p.act.data.tried = true;
    if (Math.random() < ch) {
      sfx('block'); sfx('ooh'); this.pop('BLOCKED!', '#7ab4ff'); this.shake = 4; this.cheer = 1.2; p.st.blk++; this.note('block', p);
      this.burst(target.x + target.facing * 8, target.y, Math.max(40, p.z + 50), 'REJECTED!', '#7ab4ff');
      if (target.act) { target.act = null; target.z = 0; }
      b.holder = null; b.shot = null; b.state = 'loose';
      b.x = target.x + target.facing * 8; b.y = target.y; b.z = Math.max(40, p.z + 50);
      b.vx = p.facing * 160; b.vy = (Math.random() - 0.5) * 80; b.vz = 40;
      this.gain(p, 15); this.reboundable = true;
      this.sparkle(b.x, b.y, b.z, '#ffffff', 8);
    }
  }

  releasePass(p: Player, to: Player, oop = false) {
    const b = this.ball;
    if (b.holder !== p) return;
    b.holder = null; b.state = 'pass'; b.pass = { from: p, to, speed: oop ? 400 : 430, rolled: new Set(), oop };
    b.z = 30; sfx('pass');
    this.gain(p, 3);
    this.lastPass = { from: p, to, t: this.time };
    const k = this.ctl.indexOf(p);
    if (k >= 0 && this.soloIdx(p.team) === k) this.ctl[k] = to;
    if (oop && !to.act) {
      // the receiver takes off now and meets the ball at the top
      const d = Math.hypot(to.x - p.x, to.y - p.y) + 40;
      const [name, style] = comboOf(p.def.id, to.def.id);
      to.facing = this.dir(to.team);
      this.doDunk(to, true, style);
      to.turbo = Math.min(100, to.turbo + 25);
      to.act!.data.scale = Math.max(1, Math.min(2.4, (d / 400 + 0.18) / 0.44));
      to.act!.data.oop = { from: p, name };
      this.pop('ALLEY-OOP!', '#ff98b4', false);
    }
  }

  releaseShot(p: Player, kind: 'jump' | 'dunk' | 'special') {
    const b = this.ball;
    if (b.holder !== p) return;
    const r = this.rim(p.team);
    const d = Math.hypot((p.x - r.x) / 195, (p.y - r.y) / 122);
    let pts = kind === 'special' ? 3 : d > 1.0 ? 3 : 2;
    if (kind === 'special' && (p.lvl || 0) >= 5) pts = 4;                       // max level: gold super
    if (kind === 'dunk' && this.s.twist === 'dunk3') pts = 3;
    const fc = this.four;
    if (kind === 'jump' && fc && fc.team === p.team && Math.hypot((p.x - fc.x) / 24, (p.y - fc.y) / 11) <= 1) pts = 4;
    let chance: number;
    const timing: number | undefined = p.act?.data?.timing;
    if (kind === 'special') chance = 0.93;
    else if (kind === 'dunk') chance = 0.72 + 0.25 * p.def.dunk;
    else {
      let base = d < 0.3 ? 0.78 : d < 1 ? 0.7 - 0.22 * d : 0.5 - 0.5 * (d - 1);
      base = Math.max(0.04, base);
      base *= d > 1 ? 0.55 + 0.9 * p.def.three : 0.7 + 0.6 * p.def.shoot;
      const c = this.nearestOpp(p);
      const ctl = this.isCtl(p);
      if (c < 24) base *= ctl ? this.d.contest : 0.55; else if (c < 42) base *= ctl ? 0.9 : 0.8;
      if (p.inHaz) base *= 0.8;
      // rooftop wind: helps shots going with it, hurts shots into it, more the longer the shot
      if (this.windy) base += this.wind * this.dir(p.team) * 0.14 * Math.min(1.2, d);
      if (this.boost[p.team]) base += 0.06;
      if (this.frenzy[p.team] > 0) base += 0.12;
      base += 0.02 * (p.lvl || 0);
      if (p.buff === 'aim') { base += 0.3; p.buff = null; this.sparkle(p.x, p.y, 60, '#ff98b4', 6); }
      if (timing !== undefined) {
        const off = Math.abs(timing - 0.5);
        base += off < 0.08 ? 0.32 : off < 0.25 ? 0.05 : -0.25;
        this.mini.last = off < 0.08 ? 'PERFECT' : off < 0.25 ? 'GOOD' : 'EARLY';
        if (off >= 0.25 && timing > 0.5) this.mini.last = 'LATE';
      }
      chance = Math.max(0.03, base);
    }
    chance *= this.isCtl(p) ? this.d.help : (this.hum(p) ? 1 : this.d.shot);
    if (p.hot && kind === 'jump') chance = Math.min(0.95, chance + 0.35);
    if (kind === 'dunk' && p.act?.data?.big) chance = Math.min(0.97, chance + 0.05);
    if (kind === 'dunk' && p.act?.data?.oop) chance = Math.min(0.97, chance + 0.1);
    const made = Math.random() < Math.min(0.97, chance);
    const anc = SHEETS.anims[p.anim].ball[p.frame] || [10, 50];
    const from = { x: p.x + anc[0] * p.facing, y: p.y, z: p.z + anc[1] };
    const missOff = made ? 0 : (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 4);
    const to = { x: r.x + missOff * this.dir(p.team), y: r.y + (made ? 0 : (Math.random() - 0.5) * 8), z: r.z + 4 };
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const T = kind === 'dunk' ? 0.06 : kind === 'special' ? (p.def.id === 'rafi' ? 1.6 : 1.1) : 0.55 + dist / 650;
    const apex = kind === 'dunk' ? 0 : kind === 'special' && p.def.id === 'rafi' ? 420 : 40 + dist * 0.22;
    b.holder = null; b.state = 'shot';
    b.shot = { from, to, t: 0, T, apex, made, pts, shooter: p, special: kind === 'special' ? p.def.id : null, kind, missOff, oop: p.act?.data?.oop?.from || null, timing };
    b.x = from.x; b.y = from.y; b.z = from.z;
    if (kind !== 'dunk') sfx('shoot');
    if (this.mode === 'match' && this.windy && kind === 'jump' && pts === 3 && this.wind * this.dir(p.team) < -0.4) b.shot.special = null, (b.shot as any).into = true;
  }

  // ------------------------------------------------------------ AI
  ai(p: Player, dt: number): { x: number; y: number } | null {
    const b = this.ball;
    p.think -= dt;
    const t = this.aiMove(p, dt);
    // turbo: sprint when far from where the AI wants to be, or on a drive
    if (t) {
      const far = Math.hypot(t.x - p.x, t.y - p.y);
      if (!p.aiTurbo && p.turbo > 40 && far > 90) p.aiTurbo = true;
      if (p.aiTurbo && (far < 40 || p.turbo < 5)) p.aiTurbo = false;
    } else p.aiTurbo = false;
    return t;
  }

  aiMove(p: Player, dt: number): { x: number; y: number } | null {
    const b = this.ball;
    const s = this.dir(p.team), r = this.rim(p.team);
    const myRim = this.rim(1 - p.team);
    if (this.mode !== 'match') return this.aiMini(p);
    if (this.phase === 'intro') return this.spot(p, false);
    if (this.phase === 'dead') return this.spot(p, b.lastTeam !== p.team);
    if (b.holder === p) return this.aiCarrier(p);
    // chalk stars: the nearest free player of each team goes for one close by
    if (this.stars.length && !(b.state === 'pass' && b.pass?.to === p) && !(b.holder && b.holder.team !== p.team && this.teamOf(p.team).sort((a, c) => Math.hypot(a.x - b.holder!.x, a.y - b.holder!.y) - Math.hypot(c.x - b.holder!.x, c.y - b.holder!.y))[0] === p)) {
      for (const st of this.stars) {
        const near = this.teamOf(p.team).filter(q => !this.isCtl(q)).sort((a, c) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(c.x - st.x, c.y - st.y))[0];
        if (near === p && Math.hypot(p.x - st.x, p.y - st.y) < 150 && b.state !== 'loose') return st;
      }
    }
    // loose ball or a shot in the air: the two nearest from each team chase it
    if (b.state === 'loose' || b.state === 'shot') {
      const target = b.state === 'shot' ? { x: b.shot!.to.x - s * 20 * this.dir(b.shot!.shooter.team) * s, y: b.shot!.to.y } : b;
      const mine = this.teamOf(p.team).sort((a, c) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(c.x - target.x, c.y - target.y));
      if (mine.indexOf(p) < (b.state === 'shot' ? 1 : 2) && !this.isCtl(p)) {
        if (b.state === 'loose') return { x: b.x + b.vx * 0.15, y: b.y + b.vy * 0.15 };
        return { x: target.x - this.dir(b.shot!.shooter.team) * 26, y: target.y + (p.idx - 1) * 16 };
      }
      return this.spot(p, b.lastTeam === p.team);
    }
    const attacking = (b.holder && b.holder.team === p.team) || (b.state === 'pass' && b.pass!.to.team === p.team);
    if (attacking) {
      if (b.state === 'pass' && b.pass!.to === p) return null;   // wait for the ball
      return this.spot(p, true);
    }
    // defending: mark the same-numbered opponent; the man on the ball tries steals and blocks
    const man = this.teamOf(1 - p.team).find(o => o.idx === p.idx)!;
    const carrier = b.holder;
    let mark = man;
    if (carrier && carrier !== man) {
      // help: if nobody is close to the carrier and I'm the nearest, switch onto them
      const guards = this.teamOf(p.team).filter(q => Math.hypot(q.x - carrier.x, q.y - carrier.y) < 40);
      const nearest = this.teamOf(p.team).filter(q => !this.isCtl(q))
        .sort((a, c) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(c.x - carrier.x, c.y - carrier.y))[0];
      if (!guards.length && nearest === p && this.play[carrier.team]?.kind !== 'clear') mark = carrier;
    }
    const gx = mark.x + (myRim.x - mark.x) * 0.12, gy = mark.y + (myRim.y - mark.y) * 0.12;
    const tight = mark === carrier ? 16 : 34;
    const dx = myRim.x - mark.x, dy = myRim.y - mark.y, m = Math.hypot(dx, dy) || 1;
    const tgt = { x: mark.x + dx / m * tight, y: mark.y + dy / m * tight * 0.6 };
    if (mark === carrier && carrier) {
      p.facing = carrier.x > p.x ? 1 : -1;
      const dist = Math.hypot(carrier.x - p.x, carrier.y - p.y);
      const shooting = carrier.act && (carrier.act.kind === 'shoot' || carrier.act.kind === 'dunk');
      if (shooting && dist < 34 && p.cool <= 0 && p.think <= 0) {
        p.think = this.d.react;
        if (Math.random() < this.d.block + (this.isCtl(carrier) ? 0.05 : 0.2)) { sfx('jump'); this.startAct(p, 'block'); p.cool = 0.8; return null; }
      }
      if (!shooting && dist < 26 && p.cool <= 0 && Math.random() < this.d.steal * dt * 1.3) { this.startAct(p, 'steal'); return null; }
      if (!shooting && dist < 28 && p.cool <= 0 && p.turbo > 30 && Math.random() < this.d.shove * dt) { p.turbo -= 20; sfx('swipe'); this.startAct(p, 'shove'); return null; }
    }
    void gx; void gy;
    return tgt;
  }

  aiMini(p: Player): { x: number; y: number } | null {
    const b = this.ball, r = this.rim(0);
    if (this.phase !== 'play') return null;
    if (this.mode === 'dunk') {
      if (b.holder !== p) return null;
      p.aiTurbo = Math.abs(r.x - p.x) < 260;
      if (p.think <= 0) { p.think = 0.1; const dk = this.canDunk(p, p.aiTurbo); if (dk === 2 && Math.random() < 0.25) { this.doDunk(p, true, ['spin', 'flip', 'high'][Math.floor(Math.random() * 3)]); return null; } }
      return { x: r.x - 20, y: r.y };
    }
    const spot = this.mode === 'three' ? this.spots[this.mini.rack] : this.spots[this.mini.spot];
    if (!spot) return null;
    if (b.holder !== p) return b.state === 'loose' && !b.hidden ? b : spot;
    if (Math.hypot(p.x - spot.x, p.y - spot.y) > 10 && this.mode === 'around') return spot;
    if (p.think <= 0) { p.think = 0.3; const m = this.meter(); if (Math.abs(m - 0.5) < 0.2 || Math.random() < 0.1) this.doShoot(p, m); }
    return null;
  }

  spot(p: Player, attack: boolean): { x: number; y: number } {
    const team = p.team;
    const s = this.dir(team);
    if (attack) {
      const r = this.rim(team);
      const pc = this.playSpot(p);
      if (pc) return pc;
      const spots = [[-150, -72], [-150, 78], [-235, 0], [-70, -56], [-70, 60], [-200, -90]];
      if (p.think <= 0) { p.think = 1.4 + Math.random() * 1.6; p.spot = (p.spot + 1 + Math.floor(Math.random() * 2)) % spots.length; }
      const sp = spots[(p.spot + p.idx * 2) % spots.length];
      return this.clampPt({ x: r.x + sp[0] * s, y: r.y + sp[1] });
    }
    const myRim = this.rim(1 - team);
    const spots = [[60, -40], [60, 44], [110, 0]];
    const sp = spots[p.idx];
    return this.clampPt({ x: myRim.x + sp[0] * -this.dir(1 - team), y: myRim.y + sp[1] });
  }
  clampPt(q: { x: number; y: number }) {
    return { x: Math.max(this.x0 + 12, Math.min(this.x1 - 12, q.x)), y: Math.max(this.y0 + 8, Math.min(this.y1 - 6, q.y)) };
  }

  aiCarrier(p: Player): { x: number; y: number } | null {
    const r = this.rim(p.team), s = this.dir(p.team);
    // a 4-point circle on our end: go and shoot from it now and then
    const fc = this.four;
    if (fc && fc.team === p.team && (p.idx + Math.floor(this.time / 6)) % 2 === 0) {
      const inC = Math.hypot((p.x - fc.x) / 24, (p.y - fc.y) / 11) <= 0.8;
      if (inC && p.think <= 0) { p.think = 0.35; if (Math.random() < 0.7) { this.doShoot(p); return null; } }
      if (!inC) return fc;
    }
    const dx = Math.abs(p.x - r.x), dy = Math.abs(p.y - r.y);
    const d = Math.hypot((p.x - r.x) / 195, (p.y - r.y) / 122);
    const open = this.nearestOpp(p);
    if (p.think <= 0) {
      p.think = this.d.react + Math.random() * 0.25;
      const hurry = this.shotClock < 3 || (this.clock < 3 && !this.overtime && this.score[p.team] <= this.score[1 - p.team]);
      if (p.energy >= 100 && d < 1.3 && Math.random() < 0.3) { this.doSpecial(p); return null; }
      const oop = this.oopTarget(p);
      if (oop && d > 0.5 && Math.random() < 0.22) { this.doOop(p, oop); return null; }
      if (dx < 78 && dy < 48 && Math.random() < 0.25 + p.def.dunk * 0.5) { this.doDunk(p, p.turbo > 30 && Math.random() < 0.4); return null; }
      if (p.turbo > 30 && this.canDunk(p, true) === 2 && open > 26 && Math.random() < 0.15 + p.def.dunk * 0.35) { this.doDunk(p, true); return null; }
      if (hurry && d < 1.6) { this.doShoot(p); return null; }
      const held0 = 15 - this.shotClock;
      if (open > 30 && d < 0.95 && Math.random() < 0.5) { this.doShoot(p); return null; }
      if (held0 > 3 && d < 1.1 && open > 20 && Math.random() < 0.4) { this.doShoot(p); return null; }
      if (open > 36 && d > 0.95 && d < 1.25 && Math.random() < p.def.three * 0.6) { this.doShoot(p); return null; }
      const held = 15 - this.shotClock;
      if ((open < 26 && Math.random() < 0.35) || (held > 4 && Math.random() < 0.25)) {
        const t = this.passTarget(p);
        if (t && this.openness(t) > this.openness(p) - 5) { this.doPass(p, t); return null; }
      }
      // pick a driving lane away from the nearest defender
      const opp = this.teamOf(1 - p.team).sort((a, c) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y))[0];
      const lane = opp && Math.abs(opp.y - p.y) < 30 && (opp.x - p.x) * s > 0 ? (opp.y > p.y ? -50 : 50) : (Math.random() - 0.5) * 60;
      p.aiTarget = this.clampPt({ x: r.x - s * (40 + Math.random() * 40), y: r.y + lane });
    }
    return p.aiTarget || r;
  }

  // ------------------------------------------------------------ movement & ball
  moveAll(dt: number) {
    for (const p of this.players) {
      if (p.act?.kind === 'dunk') continue;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const c = this.clampPt(p); p.x = c.x; p.y = c.y;
      // hazards
      let hz: Hazard | null = null;
      for (const h of this.st.hazards) if (((p.x - h.x) / h.rx) ** 2 + ((p.y - h.y) / h.ry) ** 2 < 1) hz = h;
      if (hz && hz !== p.inHaz && hz.kind === 'puddle') {
        this.splash(p.x, p.y); sfx('splash');
        if (!p.act && p.turboOn && Math.random() < 0.6) { this.pop('SPLASH!', '#b4e4ff', false); this.fall(p); if (this.isCtl(p)) this.flags.add('splash'); }
      }
      const spd = Math.hypot(p.vx, p.vy);
      if (hz?.kind === 'sand' && spd > 30 && Math.random() < 0.3) this.dust(p.x, p.y, '#f8d878');
      p.stepT -= 1 / 60;
      if (hz && spd > 30 && p.stepT <= 0) {
        p.stepT = 0.16;
        if (hz.kind === 'sand') this.decal('foot', p.x + (Math.random() - 0.5) * 6, p.y + 1, p.facing);
        else this.ring(p.x, p.y + 1);
      }
      // sharp turn at speed: skid
      if (p.facing !== p.lastFacing && spd > 80 && !p.act && p.z === 0) {
        p.skid = 0.13; this.decal('skid', p.x, p.y + 1, p.facing); for (let i = 0; i < 3; i++) this.dust(p.x + p.lastFacing * 6, p.y + 1, '#ffffff');
      }
      p.lastFacing = p.facing;
      p.skid = Math.max(0, p.skid - 1 / 60); p.catchT = Math.max(0, p.catchT - 1 / 60);
      p.inHaz = hz;
    }
    // keep players from stacking on each other
    for (let i = 0; i < this.players.length; i++) for (let j = i + 1; j < this.players.length; j++) {
      const a = this.players[i], c = this.players[j];
      const dx = c.x - a.x, dy = (c.y - a.y) * 1.8, m = Math.hypot(dx, dy);
      const R = a.team === c.team ? 22 : 17;
      if (m < R && m > 0.01) {
        const push = (R - m) / 2;
        const ux = dx / m, uy = dy / m / 1.8;
        if (a.act?.kind !== 'dunk') { a.x -= ux * push; a.y -= uy * push; }
        if (c.act?.kind !== 'dunk') { c.x += ux * push; c.y += uy * push; }
      }
    }
  }

  updateBall(dt: number) {
    const b = this.ball;
    b.spin += dt * (b.state === 'held' ? 4 : 12);
    if (b.state === 'held' && b.holder) {
      const p = b.holder;
      const a = SHEETS.anims[p.anim];
      const anc = a.ball[p.frame];
      if (p.hot && Math.random() < 0.5) this.fire(b);
      if (anc) { b.x = p.x + anc[0] * p.facing; b.y = p.y + 0.5; b.z = p.z + anc[1]; }
      else {
        // dribbling on the run: bounce beside the player
        const ph = (this.time * 6.5 + p.idx) % 1;
        const h = Math.abs(Math.sin(ph * Math.PI)) * 26;
        const prevZ = b.z;
        b.x = p.x + p.facing * 13; b.y = p.y + 2; b.z = p.z + 4 + h;
        if (prevZ > 8 && b.z <= 8 && p === this.human) { /* soft bounce */ }
      }
      return;
    }
    if (b.state === 'pass' && b.pass) {
      const t = b.pass.to;
      const tx = t.x + t.facing * 8, ty = t.y, tz = 30 + t.z;
      const dx = tx - b.x, dy = ty - b.y, dz = tz - b.z, m = Math.hypot(dx, dy, dz);
      const stepLen = b.pass.speed * dt;
      if (b.pass.oop && Math.random() < 0.8) this.addP({ x: b.x, y: b.y, z: b.z, life: 0.4, kind: 'trail', colour: Math.random() < 0.5 ? b.pass.from.def.colour : t.def.colour, size: 3 });
      // interceptions
      for (const o of this.teamOf(1 - t.team)) {
        if (b.pass.rolled.has(o) || o.act?.kind === 'fall') continue;
        if (b.pass.oop) break;
        if (Math.hypot(o.x - b.x, (o.y - b.y) * 1.5) < (this.isCtl(o) ? 20 : 12)) {
          b.pass.rolled.add(o);
          let ch = 0.05 + 0.2 * o.def.steal;
          if (this.isCtl(o)) ch = 0.35 + 0.4 * o.def.steal; else if (this.hum(t)) ch *= this.d.steal;
          if (o.buff === 'grab') { ch = 1; o.buff = null; }
          if (Math.random() < ch) { sfx('steal'); this.pop('PICKED OFF!', '#9cf08a', false); o.st.stl++; this.gain(o, 12); this.grab(o); return; }
        }
      }
      if (m <= stepLen + 6) { sfx('catch'); this.grab(t); if (!t.act) t.catchT = 0.14; return; }
      b.x += dx / m * stepLen; b.y += dy / m * stepLen; b.z += dz / m * stepLen;
      return;
    }
    if (b.state === 'shot' && b.shot) { this.flyShot(dt); return; }
    // loose / through / dead: physics
    b.vz -= GRAV * dt;
    if (this.windy && b.z > 0) b.vx += this.wind * 40 * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.z <= 0) {
      b.z = 0;
      if (Math.abs(b.vz) > 40) { b.vz = -b.vz * 0.62; sfx('bounce'); } else b.vz = 0;
      b.vx *= 0.82; b.vy *= 0.82;
    }
    if (b.x < this.x0 + 4 || b.x > this.x1 - 4) { b.vx = -b.vx * 0.6; b.x = Math.max(this.x0 + 4, Math.min(this.x1 - 4, b.x)); }
    if (b.y < this.y0 + 4 || b.y > this.y1 - 4) { b.vy = -b.vy * 0.6; b.y = Math.max(this.y0 + 4, Math.min(this.y1 - 4, b.y)); }
    if (b.state === 'loose' && this.phase === 'play') {
      for (const p of this.players) {
        if (p.noGrab > 0 || (p.act && p.act.kind !== 'block' && p.act.kind !== 'steal')) continue;
        if (Math.hypot(p.x - b.x, (p.y - b.y) * 1.4) < 15 && b.z < 40 + p.z) {
          if (b.lastTeam >= 0 && b.lastTeam !== p.team && b.z > 20) this.pop('REBOUND!', '#ffffff', false);
          if (this.reboundable && this.mode === 'match') { p.st.reb++; this.gain(p, 8); }
          this.reboundable = false;
          sfx('catch'); this.grab(p); if (p.act) { p.act = null; p.z = 0; } break;
        }
      }
    }
  }

  flyShot(dt: number) {
    const b = this.ball, sh = b.shot!;
    sh.t += dt;
    const u = Math.min(1, sh.t / sh.T);
    const { from, to } = sh;
    if (sh.special === 'moss') {
      // Burrow Shot: dives into the court, tunnels to the hoop, pops up into the rim
      if (u < 0.15) { const k = u / 0.15; b.x = from.x; b.y = from.y; b.z = from.z * (1 - k); }
      else if (u < 0.8) {
        const k = (u - 0.15) / 0.65;
        b.x = from.x + (to.x - from.x) * k; b.y = from.y + (to.y - from.y) * k; b.z = -10;
        if (Math.random() < 0.7) this.dust(b.x, b.y, '#8c5434');
      } else { const k = (u - 0.8) / 0.2; b.x = to.x; b.y = to.y; b.z = to.z * Math.sin(k * Math.PI / 2) + (1 - k) * 0; if (k < 0.2) this.puff(b.x, b.y, 3); }
    } else if (sh.special === 'tess') {
      b.x = from.x + (to.x - from.x) * u; b.y = from.y + (to.y - from.y) * u + Math.sin(u * Math.PI * 5) * 26 * (1 - u);
      b.z = from.z + (to.z - from.z) * u + 4 * sh.apex * u * (1 - u);
    } else if (sh.special === 'ziggy') {
      // zigzag zap: sharp lightning zigzags on the way up
      const zz = ((u * 6) % 1 < 0.5 ? (u * 6) % 1 : 1 - (u * 6) % 1) * 2 - 0.5;
      b.x = from.x + (to.x - from.x) * u; b.y = from.y + (to.y - from.y) * u + zz * 30 * (1 - u);
      b.z = from.z + (to.z - from.z) * u + 4 * sh.apex * u * (1 - u);
    } else if (sh.special === 'fen') {
      // tail spin: a loop-the-loop on the way in
      const a = u * Math.PI * 2;
      b.x = from.x + (to.x - from.x) * u + Math.sin(a) * 24 * (1 - u) * this.dir(sh.shooter.team);
      b.y = from.y + (to.y - from.y) * u;
      b.z = from.z + (to.z - from.z) * u + 4 * sh.apex * u * (1 - u) + (1 - Math.cos(a)) * 18 * (1 - u);
    } else {
      b.x = from.x + (to.x - from.x) * u; b.y = from.y + (to.y - from.y) * u;
      b.z = from.z + (to.z - from.z) * u + 4 * sh.apex * u * (1 - u);
      if (this.windy && sh.kind === 'jump') b.x += this.wind * 34 * Math.sin(Math.PI * u);
    }
    if (sh.special) this.trail(sh.special, b);
    else if (sh.shooter.hot) this.fire(b);
    if (u < 1) return;
    if (this.mode !== 'match') return this.miniArrive(sh);
    // arrived at the rim
    const shooter = sh.shooter;
    if (sh.made) {
      b.state = 'through'; b.shot = null;
      b.x = to.x; b.y = to.y; b.z = to.z - 4; b.vx = 0; b.vy = 0; b.vz = -60;
      this.score[shooter.team] += sh.pts;
      this.scored(shooter, sh);
      shooter.st.pts += sh.pts; if (sh.kind === 'dunk') shooter.st.dnk++; if (sh.pts === 3 && sh.kind === 'jump') shooter.st.thr++;
      this.gain(shooter, 10);
      // assist: the pass that set this up
      const lp = this.lastPass;
      if (lp && lp.to === shooter && lp.from.team === shooter.team && this.time - lp.t < 4) { lp.from.st.ast++; this.gain(lp.from, 12); }
      this.lastPass = null;
      if (this.hum(shooter)) {
        if (sh.kind === 'special') this.flags.add('super');
        if (sh.kind === 'dunk' && shooter.act?.data?.big && !sh.oop) this.flags.add('fly');
        if (sh.oop) this.flags.add('oop');
        if ((sh as any).into) this.flags.add('wind');
        if (!this.overtime && this.clock < 2) this.flags.add('buzzer');
      }
      if (sh.oop) {
        const [name] = comboOf(sh.oop.def.id, shooter.def.id);
        this.banner = { text: name, sub: `${sh.oop.def.name} + ${shooter.def.name} alley-oop!`, t: 0, colour: '#ff98b4' };
        this.gain(sh.oop, 20); this.gain(shooter, 10);
        this.sparkle(to.x, to.y, to.z, sh.oop.def.colour, 14); this.sparkle(to.x, to.y, to.z, shooter.def.colour, 14);
      }
      const ns = this.dir(shooter.team) > 0 ? 1 : 0;
      this.cheer = 2.2; this.net[ns].s = Math.max(this.net[ns].s, 1); this.net[ns].t = 0;
      if (sh.kind === 'special') this.burst(to.x, to.y, to.z, 'SUPER!', shooter.def.colour);
      for (const o of this.teamOf(1 - shooter.team)) { if (o.hot) this.pop('COOLED OFF', '#7ab4ff', false); o.hot = false; o.streak = 0; }
      for (const o of this.teamOf(shooter.team)) if (o !== shooter) o.streak = 0;
      shooter.streak++;
      if (shooter.streak >= 3 && !shooter.hot) { shooter.hot = true; if (!this.banner) this.banner = { text: 'RED HOT!', sub: shooter.def.name + ' is on a roll', t: 0, colour: '#ff7a20' }; sfx('ready'); if (this.hum(shooter)) this.flags.add('hot'); }
      const side = this.dir(shooter.team) > 0 ? 1 : 0;
      if (sh.kind === 'dunk') {
        const big = shooter.act?.data?.big;
        sfx('dunk'); if (!sh.oop) this.pop(big ? ['KA-BLAM!', 'SKY HIGH SLAM!', 'WINDMILL WOW!', 'RIM ROCKER!'][Math.floor(Math.random() * 4)] : 'SLAM DUNK!', '#ff7a20');
        this.shake = big ? 12 : 8; this.rimShake[side] = big ? 0.6 : 0.35; this.sparkle(to.x, to.y, to.z, '#ffd23a', big ? 26 : 14);
        this.burst(to.x, to.y, to.z, ['POW!', 'BAM!', 'WHAM!', 'KRAK!'][Math.floor(Math.random() * 4)], '#ffd23a');
        this.net[side].s = 1.2; this.net[side].t = 0;
        if (big) { this.flash = 0.5; this.slow = 0.25; this.zoom = 0.55; this.zoomAt = { ...to }; }
      }
      else if (sh.kind === 'special') { sfx('dunk'); sfx('swish'); this.pop('SUPER SHOT!', sh.shooter.def.colour); this.shake = 7; this.sparkle(to.x, to.y, to.z, '#ffffff', 22); this.flash = 0.7; }
      else { sfx('swish'); this.pop(sh.pts === 3 ? (Math.random() < 0.5 ? 'FROM DOWNTOWN!' : 'THREE!') : (Math.random() < 0.5 ? 'NOTHING BUT NET!' : 'SWISH!'), sh.pts === 3 ? '#ff98b4' : '#ffd23a'); this.sparkle(to.x, to.y, to.z - 8, '#ffffff', 8); this.rimShake[side] = 0.15; }
      sfx('cheer');
      if (this.overtime || (this.clock <= 0) || (this.s.target && this.score[shooter.team] >= this.s.target)) {
        this.phase = 'dead'; this.phaseT = 0; this.deadNext = () => this.finish(); return;
      }
      this.phase = 'dead'; this.phaseT = 0;
      this.deadNext = () => { this.phase = 'play'; this.giveBall(1 - shooter.team, true); };
    } else {
      sfx('rim');
      this.net[this.dir(shooter.team) > 0 ? 1 : 0].s = 0.35;
      this.rimShake[this.dir(shooter.team) > 0 ? 1 : 0] = 0.2;
      b.state = 'loose'; b.shot = null;
      const s = this.dir(shooter.team);
      b.vx = -s * (60 + Math.random() * 110); b.vy = (Math.random() - 0.5) * 140; b.vz = 120 + Math.random() * 110;
      b.lastTeam = shooter.team;
      this.shotClock = 15; this.reboundable = true;
      if (sh.kind === 'dunk') this.pop('NO GOOD!', '#ff8a7a', false);
    }
  }

  // ------------------------------------------------------------ animation & effects
  animate(dt: number) {
    for (const p of this.players) {
      if (p.act) continue;
      const spd = Math.hypot(p.vx, p.vy);
      const moving = spd > 18;
      const has = this.ball.holder === p;
      const guard = !has && this.defending(p) && spd < 105 && !p.turboOn && this.phase === 'play';
      const incoming = this.ball.state === 'pass' && this.ball.pass!.to === p && Math.hypot(this.ball.x - p.x, this.ball.y - p.y) < 60;
      const want: AnimName = p.skid > 0 ? 'skid' : incoming ? 'catch' : p.catchT > 0 ? 'catch' : guard ? 'guard' : moving ? (has ? 'dribblerun' : 'run') : has ? 'dribble' : 'idle';
      if (want !== p.anim) { p.anim = want; p.animT = 0; p.frame = 0; }
      p.animT += dt;
      const meta = SHEETS.anims[p.anim];
      const fd = p.anim === 'run' || p.anim === 'dribblerun' ? (p.turboOn ? 0.04 : 0.055) * (1.1 / Math.max(0.8, p.def.speed)) : p.anim === 'dribble' ? 0.11 : p.anim === 'guard' ? (moving ? 0.1 : 0.32) : 0.6;
      let nf = Math.floor(p.animT / fd) % meta.frames;
      if (p.anim === 'catch') nf = p.catchT > 0 ? 1 : 0;
      if (p.anim === 'dribblerun' && nf % 4 === 2 && p.frame % 4 !== 2) sfx('bounce');
      if (p.anim === 'run' && nf !== p.frame && (nf === 0 || nf === 3) && Math.random() < 0.5) this.dust(p.x - p.facing * 6, p.y + 1, '#ffffff');
      if (p.anim === 'dribble' && nf === 2 && p.frame !== 2) sfx('bounce');
      p.frame = nf;
    }
  }

  updateFx(dt: number) {
    for (const q of this.pops) q.t += dt;
    this.pops = this.pops.filter(q => q.t < 1.1);
    for (const k of this.parts) {
      k.life -= dt; k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt;
      if (k.kind !== 'trail') k.vz -= (k.kind === 'dust' ? 20 : 200) * dt;
      if (k.z < 0) { k.z = 0; k.vz *= -0.3; k.vx *= 0.6; }
    }
    this.parts = this.parts.filter(k => k.life > 0);
  }
  addP(k: Partial<Particle>) {
    if (this.parts.length > 400) return;
    const q = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0.5, kind: 'dust', colour: '#fff', size: 2, ...k } as Particle; q.max = q.life; this.parts.push(q);
  }
  dust(x: number, y: number, colour: string) {
    this.addP({ x, y, z: 2, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 10, vz: 20 + Math.random() * 20, life: 0.35, kind: 'dust', colour, size: 2 + Math.random() * 2 });
  }
  puff(x: number, y: number, n: number) { for (let i = 0; i < n; i++) this.addP({ x: x + (Math.random() - 0.5) * 16, y: y + (Math.random() - 0.5) * 4, z: 1, vx: (Math.random() - 0.5) * 80, vy: (Math.random() - 0.5) * 20, vz: 30, life: 0.4, kind: 'dust', colour: '#ffffff', size: 3 }); }
  ring(x: number, y: number) { this.addP({ x, y, z: 0, life: 0.6, kind: 'ring', colour: '#c8ecff', size: 4 }); }
  splash(x: number, y: number) { this.ring(x, y); this.ring(x, y); for (let i = 0; i < 12; i++) this.addP({ x, y, z: 2, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 40, vz: 80 + Math.random() * 80, life: 0.6, kind: 'drop', colour: '#b4e4ff', size: 2 }); }
  sparkle(x: number, y: number, z: number, colour: string, n: number) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 90; this.addP({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.3, vz: Math.sin(a) * v + 60, life: 0.6, kind: 'star', colour, size: 2 }); }
  }
  fire(b: Ball) {
    const R = Math.random;
    this.addP({ x: b.x + (R() - 0.5) * 8, y: b.y, z: b.z + (R() - 0.5) * 8, vx: (R() - 0.5) * 20, vy: 0, vz: 40 + R() * 30, life: 0.3, kind: 'trail', colour: R() < 0.4 ? '#ffd23a' : R() < 0.7 ? '#ff7a20' : '#ee3b3b', size: 4 });
  }
  trail(id: string, b: Ball) {
    const R = Math.random;
    switch (id) {
      case 'pip': // carrot rocket: flame + green leaves
        for (let i = 0; i < 2; i++) this.addP({ x: b.x, y: b.y, z: b.z, vx: (R() - 0.5) * 30, vy: 0, vz: (R() - 0.5) * 30, life: 0.35, kind: 'trail', colour: R() < 0.5 ? '#ff7a20' : '#ffd23a', size: 4 });
        if (R() < 0.3) this.addP({ x: b.x, y: b.y, z: b.z + 4, vx: 0, vy: 0, vz: 10, life: 0.4, kind: 'trail', colour: '#3cc35a', size: 3 });
        break;
      case 'bramble': // spike ball: brown spikes flying off
        if (R() < 0.6) { const a = R() * 6.28; this.addP({ x: b.x, y: b.y, z: b.z, vx: Math.cos(a) * 60, vy: 0, vz: Math.sin(a) * 60, life: 0.3, kind: 'spike', colour: '#8c5434', size: 3 }); }
        break;
      case 'juno': { // chalk rainbow
        const cols = ['#ee3b3b', '#ff7a20', '#ffd23a', '#3cc35a', '#2f6fe0', '#9a5ce8'];
        cols.forEach((c, i) => this.addP({ x: b.x, y: b.y, z: b.z - 7 + i * 2.4, life: 0.7, kind: 'trail', colour: c, size: 3 }));
        break;
      }
      case 'rafi': // sky hook: clouds
        if (R() < 0.5) this.addP({ x: b.x + (R() - 0.5) * 8, y: b.y, z: b.z, life: 0.8, kind: 'cloud', colour: '#ffffff', size: 6 + R() * 4 });
        break;
      case 'tess': // star shot
        if (R() < 0.7) this.addP({ x: b.x, y: b.y, z: b.z, vx: (R() - 0.5) * 40, vy: 0, vz: (R() - 0.5) * 40, life: 0.6, kind: 'star', colour: R() < 0.5 ? '#ffd23a' : '#ffffff', size: 3 });
        break;
      case 'moss':
        break;
      case 'fen': // tail spin: orange and white swirl
        for (let i = 0; i < 2; i++) this.addP({ x: b.x + (R() - 0.5) * 6, y: b.y, z: b.z + (R() - 0.5) * 6, vx: (R() - 0.5) * 20, vy: 0, vz: (R() - 0.5) * 20, life: 0.45, kind: 'trail', colour: R() < 0.6 ? '#ff9a40' : '#ffffff', size: 4 });
        break;
      case 'ziggy': // zigzag zap: yellow sparks
        this.addP({ x: b.x, y: b.y, z: b.z, life: 0.5, kind: 'trail', colour: '#ffd23a', size: 4 });
        if (R() < 0.5) this.addP({ x: b.x, y: b.y, z: b.z, vx: (R() - 0.5) * 80, vy: 0, vz: (R() - 0.5) * 80, life: 0.25, kind: 'star', colour: '#ffffff', size: 2 });
        break;
    }
  }
}
