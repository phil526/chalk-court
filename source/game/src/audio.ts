// Small synth: sound effects and a looping chiptune, no files needed.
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

export function sfx(name: string) {
  if (!ctx || !settings.sound) return;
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
export function music(on: boolean) {
  if (!ctx) return;
  if (on && settings.music && !musicOn) {
    musicOn = true; step = 0; nextT = ctx.currentTime + 0.1;
    timer = setInterval(schedule, 50);
  } else if ((!on || !settings.music) && musicOn) {
    musicOn = false; clearInterval(timer);
  }
}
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
