// Sound: recorded effects and music (Higgsfield, 5 Dec 2026, see recs.ts and tools/audio.py), the PALAX
// menu tick and chime, and the old synth beeps as a fallback until the recordings are decoded.
import { RECS, LOOPS } from './recs';
import { CHIME_LEVEL, CHIME_RATE, menuChime, menuTick } from './chimes';
let ctx: AudioContext | null = null;
let master: GainNode, sfxBus: GainNode, musBus: GainNode;
export const settings = { music: true, sound: true };

export const audioReady = () => !!ctx && ctx.state === 'running';
export function unlock() {
  if (!ctx) {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    musBus = ctx.createGain(); musBus.gain.value = 0.32; musBus.connect(master);
    loadRecs(ctx);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function tone(f: number, dur: number, type: OscillatorType, vol: number, t0 = 0, slide = 0, bus?: GainNode) {
  if (!ctx) return;
  const t = ctx.currentTime + t0;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf: AudioBuffer | null = null;
function noise(dur: number, vol: number, freq: number, t0 = 0, q = 1) {
  if (!ctx) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + t0;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + dur + 0.02);
}

// game sound name -> recording, volume, random pitch spread
const MAP: Record<string, [string, number, number]> = {
  bounce: ['bounce', 0.55, 0.06], pass: ['pass', 0.55, 0.05], catch: ['catch', 0.6, 0.06], shoot: ['pass', 0.32, 0.04],
  swish: ['swish', 0.9, 0.03], rim: ['rim', 0.75, 0.05], dunk: ['dunk', 1, 0.03], steal: ['steal', 0.8, 0.04],
  swipe: ['pass', 0.3, 0.1], block: ['block', 0.9, 0.04], fall: ['fall', 0.7, 0.05], jump: ['squeak', 0.45, 0.08],
  whistle: ['whistle', 0.55, 0], buzzer: ['buzzer', 0.6, 0], special: ['special', 0.75, 0], ready: ['sparkle', 0.55, 0.03],
  cheer: ['cheer', 0.7, 0.05], ooh: ['ooh', 0.55, 0.04], horn: ['horn', 0.6, 0], coin: ['coin', 0.6, 0.02],
  buy: ['buy', 0.7, 0], sparkle: ['sparkle', 0.6, 0.04], shove: ['shove', 0.75, 0.06], chalk: ['chalk', 0.6, 0.06],
  splash: ['splash', 0.8, 0.06], levelup: ['levelup', 0.7, 0],
};
const BUF: Record<string, AudioBuffer> = {};
let chimeBufs: { tick: AudioBuffer; chime: AudioBuffer } | null = null;
async function loadRecs(c: AudioContext) {
  try {
    const mk = (x: Float32Array) => { const b = c.createBuffer(1, x.length, CHIME_RATE); b.getChannelData(0).set(x); return b; };
    chimeBufs = { tick: mk(menuTick()), chime: mk(menuChime()) };
  } catch (e) { console.warn('menu chime not built', e); }
  // short effects first, the long music last, so the game makes its noises as soon as possible
  const names = Object.keys(RECS).sort((a, b) => RECS[a].length - RECS[b].length);
  for (const n of names) {
    try {
      const bin = atob(RECS[n]); const u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      // Safari wants the callback form
      BUF[n] = await new Promise<AudioBuffer>((ok, bad) => c.decodeAudioData(u.buffer, ok, bad));
      if (n === wantTrack) startTrack();
      if (n === 'crowd' && crowdOn) crowd(true);
    } catch (e) { console.warn('could not decode', n, e); }
  }
}
function play(buf: AudioBuffer, vol: number, rate = 1, bus?: GainNode) {
  const s = ctx!.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
  const g = ctx!.createGain(); g.gain.value = vol; s.connect(g); g.connect(bus || sfxBus); s.start();
}
const lastAt: Record<string, number> = {};
export function sfx(name: string) {
  if (!ctx || !settings.sound) return;
  if ((name === 'menu' || name === 'ok') && chimeBufs) { play(chimeBufs[name === 'menu' ? 'tick' : 'chime'], name === 'menu' ? CHIME_LEVEL.tick * 2.2 : CHIME_LEVEL.chime * 2.2); return; }
  const m = MAP[name];
  if (m && BUF[m[0]]) {
    // the same sound twice within 40 ms just gets louder, so skip the copy
    const now = ctx.currentTime; if (now - (lastAt[name] || -1) < 0.04) return; lastAt[name] = now;
    play(BUF[m[0]], m[1], 1 + (Math.random() * 2 - 1) * m[2]); return;
  }
  switch (name) {
    case 'bounce': tone(140, 0.08, 'sine', 0.5, 0, 0.5); break;
    case 'pass': noise(0.08, 0.25, 1800, 0, 2); tone(520, 0.05, 'square', 0.06); break;
    case 'catch': tone(220, 0.05, 'sine', 0.35); break;
    case 'shoot': tone(300, 0.12, 'square', 0.08, 0, 2); break;
    case 'swish': noise(0.35, 0.35, 3500, 0, 0.8); tone(880, 0.08, 'square', 0.08, 0.05); tone(1320, 0.12, 'square', 0.08, 0.12); break;
    case 'rim': tone(620, 0.25, 'triangle', 0.25); tone(930, 0.2, 'triangle', 0.12); break;
    case 'dunk': noise(0.3, 0.6, 300, 0, 0.7); tone(90, 0.35, 'sine', 0.7, 0, 0.5); tone(660, 0.1, 'square', 0.1, 0.05); tone(990, 0.15, 'square', 0.1, 0.12); break;
    case 'steal': tone(900, 0.06, 'square', 0.12); tone(1200, 0.08, 'square', 0.12, 0.06); break;
    case 'swipe': noise(0.1, 0.2, 2500, 0, 3); break;
    case 'block': noise(0.15, 0.5, 600, 0, 1); tone(200, 0.15, 'square', 0.2, 0, 0.5); break;
    case 'fall': tone(400, 0.35, 'square', 0.12, 0, 0.25); noise(0.15, 0.3, 400, 0.2); break;
    case 'jump': tone(260, 0.12, 'square', 0.07, 0, 1.8); break;
    case 'whistle': tone(2100, 0.35, 'sine', 0.18); tone(2160, 0.35, 'sine', 0.12); break;
    case 'buzzer': tone(160, 0.8, 'sawtooth', 0.25); tone(163, 0.8, 'square', 0.12); break;
    case 'special': for (let i = 0; i < 8; i++) tone(300 + i * 90, 0.08, 'square', 0.1, i * 0.04); noise(0.5, 0.3, 1200, 0.3, 0.5); break;
    case 'ready': tone(660, 0.08, 'square', 0.1); tone(880, 0.08, 'square', 0.1, 0.08); tone(1320, 0.14, 'square', 0.1, 0.16); break;
    case 'menu': tone(660, 0.05, 'square', 0.08); break;
    case 'ok': tone(880, 0.06, 'square', 0.1); tone(1320, 0.1, 'square', 0.1, 0.06); break;
    case 'cheer': noise(1.2, 0.25, 1500, 0, 0.4); noise(0.9, 0.2, 2500, 0.1, 0.6); break;
  }
}

// --- music: 16-step pattern, bass + lead + drums, scheduled ahead
const BPM = 150;
const BASS = [36, 36, 48, 36, 41, 41, 53, 41, 43, 43, 55, 43, 41, 41, 53, 43];
const LEAD = [72, 0, 76, 79, 0, 77, 76, 0, 74, 0, 72, 74, 76, 0, 0, 0,
              72, 0, 76, 79, 0, 81, 79, 0, 77, 76, 74, 0, 72, 0, 0, 0];
let musicOn = false, step = 0, nextT = 0, timer: any = null;
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
// --- recorded music: one looping track at a time, cross-faded; the chiptune below until it is decoded
let wantTrack = 'mus_menu', playing: { name: string; src: AudioBufferSourceNode; g: GainNode; t0: number } | null = null;
const resumeAt: Record<string, number> = {};
let musicWanted = false;
function stopTrack(fade = 0.5) {
  if (!playing || !ctx) return;
  const p = playing; playing = null;
  const len = LOOPS[p.name] || p.src.buffer!.duration;
  resumeAt[p.name] = ((ctx.currentTime - p.t0) % len + len) % len;
  p.g.gain.setTargetAtTime(0, ctx.currentTime, fade / 4); p.src.stop(ctx.currentTime + fade);
}
function startTrack() {
  if (!ctx || !musicWanted || !settings.music) return;
  const buf = BUF[wantTrack]; if (!buf) return;
  if (playing?.name === wantTrack) return;
  stopTrack();
  synthStop();
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const g = ctx.createGain(); g.gain.setValueAtTime(0, ctx.currentTime); g.gain.setTargetAtTime(1, ctx.currentTime, 0.08);
  src.connect(g); g.connect(musBus);
  // the menu and the match carry on where they left off; Frenzy and results start from their top
  const off = wantTrack === 'mus_menu' || wantTrack === 'mus_match' ? resumeAt[wantTrack] || 0 : 0;
  src.start(ctx.currentTime, off);
  playing = { name: wantTrack, src, g, t0: ctx.currentTime - off };
}
/** Pick the track: 'menu', 'match', 'frenzy' or 'results'. */
export function track(name: string) {
  const n = 'mus_' + name; if (n === wantTrack) return;
  wantTrack = n; if (musicWanted) { if (BUF[n]) startTrack(); }
}
export function music(on: boolean) {
  if (!ctx) return;
  musicWanted = on && settings.music;
  if (!musicWanted) { stopTrack(0.25); synthStop(); return; }
  if (BUF[wantTrack]) { startTrack(); return; }
  synthStart();
}
// the street crowd murmur under a match
let crowdOn = false, crowdNode: { src: AudioBufferSourceNode; g: GainNode } | null = null;
export function crowd(on: boolean) {
  crowdOn = on;
  if (!ctx) return;
  if (on && !crowdNode && BUF.crowd && settings.sound) {
    const src = ctx.createBufferSource(); src.buffer = BUF.crowd; src.loop = true;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, ctx.currentTime); g.gain.setTargetAtTime(0.55, ctx.currentTime, 0.3);
    src.connect(g); g.connect(sfxBus); src.start(); crowdNode = { src, g };
  } else if (!on && crowdNode) { const c = crowdNode; crowdNode = null; c.g.gain.setTargetAtTime(0, ctx.currentTime, 0.15); c.src.stop(ctx.currentTime + 0.8); }
}
function synthStart() {
  if (!ctx || musicOn) return;
  musicOn = true; step = 0; nextT = ctx.currentTime + 0.1;
  timer = setInterval(schedule, 50);
}
function synthStop() { if (musicOn) { musicOn = false; clearInterval(timer); } }
function schedule() {
  if (!ctx) return;
  const sp = 60 / BPM / 2;
  while (nextT < ctx.currentTime + 0.25) {
    const t0 = nextT - ctx.currentTime;
    const b = BASS[(step >> 1) % 16];
    if (step % 2 === 0) tone(mtof(b), sp * 1.6, 'triangle', 0.5, t0, 0, musBus);
    const l = LEAD[step % 32];
    if (l) tone(mtof(l), sp * 0.9, 'square', 0.12, t0, 0, musBus);
    if (step % 4 === 0) tone(110, 0.1, 'sine', 0.6, t0, 0.4, musBus);
    if (step % 8 === 4) { const s = ctx.createBufferSource(); if (noiseBuf) { noise(0.1, 0.2, 2000, t0, 0.8); } }
    if (step % 2 === 1) noise(0.03, 0.06, 8000, t0, 1);
    nextT += sp; step++;
  }
}
/** for tests: what is decoded and playing */
export const audioDebug = () => ({ decoded: Object.keys(BUF).length, of: Object.keys(RECS).length, track: playing?.name || (musicOn ? 'synth' : ''), want: wantTrack, crowd: !!crowdNode, state: ctx?.state || 'none', chimes: !!chimeBufs });
