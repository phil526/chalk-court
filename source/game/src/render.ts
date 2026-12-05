// Drawing: court, players, ball, effects, score panel. 512x288, pixel-crisp.
import type { Frame } from './extras';
import { IMG, FLIP, SHEETS, TEAMS, CHARS, BALLS } from './assets';
import { STAR_INFO } from './match';
import type { Match, Player, Star } from './match';
declare const PFX: { drawCtx(g: CanvasRenderingContext2D, w: number, h: number, cx: number, cy: number, s?: number): void; clear(): void };

export const VW = 512, VH = 288;
export const FONT = '"Press Start 2P", ui-monospace, monospace';
export const INK = '#1a1020';

export function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, size = 8, colour = '#fff6e6', align: CanvasTextAlign = 'center', outline = INK, ow = 3) {
  g.font = `${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle';
  x = Math.round(x); y = Math.round(y);
  if (outline) { g.lineJoin = 'round'; g.strokeStyle = outline; g.lineWidth = ow; g.strokeText(s, x, y); }
  g.fillStyle = colour; g.fillText(s, x, y);
}

export function drawSprite(g: CanvasRenderingContext2D, id: string, anim: string, frame: number, x: number, y: number, facing: number) {
  const a = SHEETS.anims[anim as keyof typeof SHEETS.anims];
  const src = facing >= 0 ? IMG[id] : FLIP[id];
  const [cw, ch] = SHEETS.cell;
  g.drawImage(src, frame * cw, a.row * ch, cw, ch, Math.round(x - 32), Math.round(y - 76), cw, ch);
}

function shadow(g: CanvasRenderingContext2D, x: number, y: number, rx: number, z: number) {
  const k = Math.max(0.35, 1 - z / 120);
  g.fillStyle = `rgba(26,16,32,${0.32 * k})`;
  g.beginPath(); g.ellipse(Math.round(x), Math.round(y), rx * k, rx * 0.28 * k + 1, 0, 0, Math.PI * 2); g.fill();
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) {
  g.fillStyle = c;
  g.fillRect(Math.round(x - r), Math.round(y), r * 2 + 1, 1);
  g.fillRect(Math.round(x), Math.round(y - r), 1, r * 2 + 1);
  if (r > 2) g.fillRect(Math.round(x - 1), Math.round(y - 1), 3, 3);
}

// ---------------------------------------------------------------- living stage state
const LAMP_TOP: Record<string, number> = { playground: 8, rooftop: 50, pier: 30 };
interface Amb {
  m: Match | null; lastT: number; decal: HTMLCanvasElement | null;
  clouds: { x: number; y: number; k: string; v: number }[]; leaves: { x: number; y: number; vx: number; vy: number; c: string }[];
  gulls: { x: number; y: number; v: number; ph: number }[]; glints: { x: number; y: number; ph: number }[];
  off: Set<number>; offT: number; crowdPh: number[];
}
const amb: Amb = { m: null, lastT: 0, decal: null, clouds: [], leaves: [], gulls: [], glints: [], off: new Set(), offT: 0, crowdPh: [] };
let buf: HTMLCanvasElement | null = null;

function resetAmb(m: Match) {
  PFX.clear();
  const st = m.st, R = Math.random;
  amb.m = m; amb.lastT = m.time;
  amb.decal = document.createElement('canvas'); amb.decal.width = st.w; amb.decal.height = st.h;
  amb.clouds = []; amb.leaves = []; amb.gulls = []; amb.glints = []; amb.off = new Set();
  if (st.sky) for (let i = 0; i < 6; i++) amb.clouds.push({ x: R() * st.w, y: 4 + R() * ((st.skyH || 50) - 30), k: R() < 0.5 ? 'cloud-a' : 'cloud-b', v: 3 + R() * 5 });
  if (st.id === 'pier') {
    for (let i = 0; i < 3; i++) amb.gulls.push({ x: R() * st.w, y: 14 + R() * 24, v: 14 + R() * 10, ph: R() * 6 });
    for (let i = 0; i < 70; i++) amb.glints.push({ x: R() * st.w, y: (st.sea![0]) + R() * (st.sea![1] - st.sea![0]), ph: R() * 6 });
  }
  amb.crowdPh = st.crowd.xs.map(() => R() * 6.28);
}

function updateAmb(m: Match) {
  const dt = Math.max(0, Math.min(0.1, m.time - amb.lastT)); amb.lastT = m.time;
  const st = m.st, R = Math.random;
  for (const c of amb.clouds) { c.x -= c.v * dt; if (c.x < -60) c.x = st.w + 10; }
  for (const gl of amb.gulls) { gl.x += gl.v * dt; gl.ph += dt * 8; if (gl.x > st.w + 20) { gl.x = -20; gl.y = 14 + R() * 24; } }
  if (st.trees && amb.leaves.length < 14 && R() < dt * 3) {
    const t = st.trees[Math.floor(R() * st.trees.length)];
    amb.leaves.push({ x: t[0] + (R() - 0.5) * 40, y: t[1] + R() * 12, vx: 6 + R() * 10, vy: 8 + R() * 8, c: R() < 0.5 ? '#3cc35a' : m.s.night ? '#1f8a48' : '#ffd23a' });
  }
  for (const l of amb.leaves) { l.x += (l.vx + Math.sin(m.time * 3 + l.y) * 12) * dt; l.y += l.vy * dt; }
  amb.leaves = amb.leaves.filter(l => l.y < 104);
  if (st.windows && st.id === 'rooftop') {
    amb.offT -= dt;
    if (amb.offT <= 0) { amb.offT = 0.3 + R() * 0.6; const i = Math.floor(R() * st.windows.length); if (amb.off.has(i)) amb.off.delete(i); else amb.off.add(i); }
  }
  // stamp new court marks
  const dg = amb.decal!.getContext('2d')!;
  for (const d of m.decals) {
    if (d.kind === 'skid') { dg.fillStyle = 'rgba(26,16,32,0.28)'; dg.fillRect(Math.round(d.x - 8), Math.round(d.y), 12, 1); dg.fillRect(Math.round(d.x - 6), Math.round(d.y + 2), 10, 1); }
    else if (d.kind === 'foot') { dg.fillStyle = 'rgba(120,80,30,0.45)'; dg.fillRect(Math.round(d.x), Math.round(d.y), 2, 1); dg.fillRect(Math.round(d.x + 3 * d.dir), Math.round(d.y + 2), 2, 1); }
    else { dg.fillStyle = 'rgba(255,255,255,0.2)'; dg.fillRect(Math.round(d.x - 4), Math.round(d.y), 8, 2); }
  }
  m.decals.length = 0;
}

function drawStage(g: CanvasRenderingContext2D, m: Match, cx: number, cy: number) {
  const st = m.st, night = !!m.s.night, t = m.time;
  if (st.sky) g.drawImage(IMG[`stage-${st.id}${night ? '-night' : ''}-sky`], cx, cy, VW, VH, 0, 0, VW, VH);
  g.globalAlpha = night ? 0.3 : 1;
  for (const c of amb.clouds) g.drawImage(IMG[c.k], Math.round(c.x - cx), Math.round(c.y - cy));
  g.globalAlpha = 1;
  if (!night) for (const gl of amb.gulls) {
    const x = Math.round(gl.x - cx), y = Math.round(gl.y - cy), f = Math.sin(gl.ph) > 0 ? 1 : 0;
    g.fillStyle = INK; g.fillRect(x - 3, y - f, 3, 1); g.fillRect(x + 1, y - f, 3, 1); g.fillRect(x, y, 1, 1);
    g.fillRect(x - 4, y + 1 - 2 * f, 1, 1); g.fillRect(x + 4, y + 1 - 2 * f, 1, 1);
  }
  g.drawImage(IMG[`stage-${st.id}${night ? '-night' : ''}`], cx, cy, VW, VH, 0, 0, VW, VH);
  // stage life
  if (st.id === 'rooftop') {
    g.fillStyle = night ? '#2a2050' : '#3a2860';
    for (const i of amb.off) { const w = st.windows![i]; g.fillRect(w[0] - cx, w[1] - cy, w[2], w[3]); }
    const cols = ['#ffd23a', '#ff98b4', '#5cc0ff', '#3cc35a'];
    st.bulbs!.forEach((b, i) => {
      const k = (b[2] + Math.floor(t * 2)) % 4, x = Math.round(b[0] - cx), y = Math.round(b[1] - cy);
      if (x < -6 || x > VW + 6) return;
      if (night) { g.fillStyle = cols[k] + '55'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
      g.fillStyle = cols[k]; g.fillRect(x - 1, y - 2, 3, 4);
    });
  }
  if (st.id === 'pier') {
    for (const gl of amb.glints) {
      const v = Math.sin(t * 2 + gl.ph);
      if (v < 0.3) continue;
      const x = Math.round(((gl.x - t * 6) % st.w + st.w) % st.w - cx), y = Math.round(gl.y - cy);
      if (x < -8 || x > VW) continue;
      g.fillStyle = night ? 'rgba(200,220,255,0.5)' : '#b4ecff'; g.fillRect(x, y, v > 0.8 ? 6 : 3, 1);
    }
    const [bx, by] = st.boat!;
    g.drawImage(IMG.boat, Math.round(bx - 16 - cx + Math.sin(t * 0.3) * 20), Math.round(by - 31 - cy + Math.sin(t * 1.6) * 1.5));
    if (night) {
      const [lx, ly] = st.lighthouse!;
      const c = Math.cos(t * 1.3);
      if (Math.abs(c) > 0.08) {
        g.fillStyle = 'rgba(255,248,200,0.16)';
        g.beginPath(); g.moveTo(lx - cx, ly - cy); g.lineTo(lx - cx + c * 420, ly - cy - 12 * Math.abs(c)); g.lineTo(lx - cx + c * 420, ly - cy + 14 * Math.abs(c)); g.fill();
      }
      g.fillStyle = 'rgba(255,248,200,0.5)'; g.beginPath(); g.arc(lx - cx, ly - cy, 6 + Math.sin(t * 6), 0, 7); g.fill();
    }
  }
  for (const l of amb.leaves) { g.fillStyle = l.c; g.fillRect(Math.round(l.x - cx), Math.round(l.y - cy), 2, Math.sin(m.time * 6 + l.x) > 0 ? 2 : 1); }
  if (night) for (const lx of st.lamps) {
    const x = lx - cx, y = LAMP_TOP[st.id] - 2 - cy;
    if (x < -40 || x > VW + 40) continue;
    const gr = g.createRadialGradient(x, y, 1, x, y, 26);
    gr.addColorStop(0, 'rgba(255,248,208,0.7)'); gr.addColorStop(1, 'rgba(255,248,208,0)');
    g.fillStyle = gr; g.fillRect(x - 26, y - 26, 52, 52);
  }
  g.drawImage(amb.decal!, cx, cy, VW, VH, 0, 0, VW, VH);
  // the crowd
  const crowd = night ? FLIP[`crowd-${st.id}-night`] : IMG[`crowd-${st.id}`];
  const cheering = m.cheer > 0 || m.phase === 'over';
  st.crowd.xs.forEach((x, i) => {
    const sx = Math.round(x - 12 - cx);
    if (sx < -24 || sx > VW) return;
    const ph = amb.crowdPh[i];
    const jump = cheering ? Math.round(Math.abs(Math.sin(t * 9 + ph)) * 5) : (Math.sin(t * 1.5 + ph) > 0.92 ? 1 : 0);
    const row = cheering && Math.sin(t * 9 + ph) > -0.6 ? 1 : 0;
    g.drawImage(crowd, (i * 7) % 10 * 24, row * 40, 24, 40, sx, Math.round(st.crowd.y - 39 - cy - jump), 24, 40);
  });
}

function drawNet(g: CanvasRenderingContext2D, x: number, y: number, n: { s: number; t: number }) {
  const s = n.s;
  for (let row = 0; row < 6; row++) {
    const yy = y + 3.5 + row * 2 * (1 + s * 0.45);
    const half = 6.6 - row * 0.6 + (s > 0.8 ? -row * 0.25 : 0);
    const sway = Math.sin(n.t * 16 + row) * s * 1.6 * (row / 5);
    for (let k = -3; k <= 3; k++) {
      const px = Math.round(x + k * half / 3 + sway), py = Math.round(yy);
      g.fillStyle = INK; g.fillRect(px - 1, py, 1, 1);
      g.fillStyle = '#ffffff'; g.fillRect(px, py, 1, 1);
      g.fillStyle = '#c4bcd0'; g.fillRect(Math.round(px + (row % 2 ? 0.8 : -0.8)), py + 1, 1, 1);
    }
  }
}

function drawBursts(g: CanvasRenderingContext2D, m: Match, cx: number, cy: number) {
  for (const b of m.bursts) {
    const k = b.t < 0.08 ? b.t / 0.08 : 1, fade = b.t > 0.45 ? 1 - (b.t - 0.45) / 0.15 : 1;
    const x = Math.round(b.x - cx), y = Math.round(b.y - b.z - cy - 6), R = 24 * k;
    g.globalAlpha = Math.max(0, fade);
    for (const [col, rr] of [[INK, R + 3], [b.colour, R], ['#ffffff', R * 0.55]] as [string, number][]) {
      g.fillStyle = col; g.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * Math.PI * 2 + 0.2, r = i % 2 ? rr * 0.55 : rr;
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8);
      }
      g.closePath(); g.fill();
    }
    if (k >= 1) text(g, b.text, x, y, 8, INK, 'center', '', 0);
    g.globalAlpha = 1;
  }
}

function drawCutIn(g: CanvasRenderingContext2D, m: Match) {
  const bn = m.banner!; const t = bn.t;
  const inK = Math.min(1, t / 0.22), outK = t > 1.2 ? Math.min(1, (t - 1.2) / 0.3) : 0;
  const k = inK * (1 - outK);
  const dir = bn.team === 0 ? 1 : -1;
  g.fillStyle = `rgba(26,16,32,${0.45 * k})`; g.fillRect(0, 0, VW, VH);
  const off = (1 - inK) * VW * -dir + outK * VW * dir;
  g.save(); g.translate(off, 0);
  // slanted band
  g.fillStyle = INK; g.beginPath(); g.moveTo(-20, 92); g.lineTo(VW + 20, 66); g.lineTo(VW + 20, 214); g.lineTo(-20, 240); g.fill();
  g.fillStyle = bn.colour; g.beginPath(); g.moveTo(-20, 96); g.lineTo(VW + 20, 70); g.lineTo(VW + 20, 210); g.lineTo(-20, 236); g.fill();
  // speed lines
  g.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 18; i++) {
    const y = 84 + ((i * 37) % 140), len = 30 + (i * 53) % 70;
    const x = ((i * 97 - t * 900 * dir) % (VW + 100) + VW + 100) % (VW + 100) - 50;
    g.fillRect(Math.round(x), y, len, 2);
  }
  const face = IMG[bn.face + '-super'];
  const fx = dir > 0 ? 40 : VW - 40 - 168;
  g.fillStyle = INK; g.fillRect(fx - 4, 72, 176, 146);
  g.fillStyle = '#fff6e6'; g.fillRect(fx - 1, 75, 170, 140);
  g.drawImage(face, 0, 0, 56, 46, fx, 77, 168, 138);
  const tx = dir > 0 ? 350 : 162;
  text(g, bn.text, tx, 132, 16, '#ffffff', 'center', INK, 6);
  text(g, bn.sub, tx, 160, 8, '#ffffff', 'center', INK, 3);
  g.restore();
}

export function drawMatch(g: CanvasRenderingContext2D, m: Match, cam: { x: number; y: number }) {
  if (amb.m !== m) resetAmb(m);
  updateAmb(m);
  const sh = m.shake;
  const cx = Math.round(cam.x + (Math.random() - 0.5) * sh), cy = Math.round(cam.y + (Math.random() - 0.5) * sh);
  const zk = m.zoom > 0 ? 1 + 0.2 * Math.sin(Math.PI * Math.min(1, (0.55 - m.zoom) / 0.55)) : 1;
  let w = g;
  if (zk > 1.001) {
    if (!buf) { buf = document.createElement('canvas'); buf.width = VW; buf.height = VH; }
    w = buf.getContext('2d')!; w.imageSmoothingEnabled = false;
  }
  drawWorld(w, m, cx, cy);
  if (w !== g) {
    const sw = VW / zk, shh = VH / zk;
    const fx = m.zoomAt.x - cx, fy = m.zoomAt.y - m.zoomAt.z - cy;
    const sx = Math.max(0, Math.min(VW - sw, fx - sw / 2)), sy = Math.max(0, Math.min(VH - shh, fy - shh / 2));
    g.drawImage(buf!, sx, sy, sw, shh, 0, 0, VW, VH);
  }
  drawPops(g, m);
  if (m.banner?.face) drawCutIn(g, m);
  drawHud(g, m);
}

function drawWorld(g: CanvasRenderingContext2D, m: Match, cx: number, cy: number) {
  drawStage(g, m, cx, cy);
  const rimY = Math.round(m.cy - 116 - cy);
  const rx1 = m.x1 - 36 - cx, rx0 = m.x0 - 28 - cx;
  const sk = (i: number) => Math.round(Math.sin(m.time * 70) * m.rimShake[i] * 5);
  g.drawImage(IMG['hoop-back'], rx1, rimY + sk(1)); g.drawImage(FLIP['hoop-back'], rx0, rimY + sk(0));
  for (const p of m.players) shadow(g, p.x - cx, p.y - cy + 1, 15, p.z);
  const b = m.ball;
  if (b.z >= 0 && !b.hidden) shadow(g, b.x - cx, b.y - cy + 1, 9, b.z);
  drawCourtMarks(g, m, cx, cy);
  drawFour(g, m, cx, cy);
  const ents: { y: number; draw: () => void }[] = [];
  for (const st of m.stars) ents.push({ y: st.y, draw: () => drawStar(g, m, st, cx, cy) });
  for (const p of m.players) ents.push({ y: p.y, draw: () => drawPlayer(g, m, p, cx, cy) });
  ents.push({ y: b.y + (b.holder ? 0.6 : 0), draw: () => drawBall(g, m, cx, cy) });
  for (const k of m.parts) if (k.kind !== 'trail' && k.kind !== 'cloud') ents.push({ y: k.kind === 'ring' ? -1e9 : k.y, draw: () => drawPart(g, k, cx, cy) });
  ents.sort((a, c) => a.y - c.y);
  for (const k of m.parts) if (k.kind === 'trail' || k.kind === 'cloud') ents.push({ y: 1e9, draw: () => drawPart(g, k, cx, cy) });
  for (const e of ents) e.draw();
  // rims bend down a little on dunks; nets stretch and sway
  const bend = (i: number) => Math.round(m.rimShake[i] * 6);
  g.drawImage(IMG['hoop-rim'], rx1, rimY + sk(1) + bend(1)); g.drawImage(FLIP['hoop-rim'], rx0, rimY + sk(0) + bend(0));
  drawNet(g, rx1 + 8, rimY + 38.5 + sk(1) + bend(1), m.net[1]);
  drawNet(g, rx0 + 56, rimY + 38.5 + sk(0) + bend(0), m.net[0]);
  if (b.state === 'shot' && b.z > 80) drawBall(g, m, cx, cy);
  PFX.drawCtx(g, VW, VH, cx, cy, 1); // pixelfx effects
  drawBursts(g, m, cx, cy);
  drawMeter(g, m, cx, cy);
  drawLook(g, m);
  if (m.flash > 0) { g.fillStyle = `rgba(255,255,255,${m.flash * 0.45})`; g.fillRect(0, 0, VW, VH); }
}

function drawPlayer(g: CanvasRenderingContext2D, m: Match, p: Player, cx: number, cy: number) {
  const x = p.x - cx, y = p.y - p.z - cy;
  if (p.flash > 0 && Math.floor(p.flash * 20) % 2 === 0) g.globalAlpha = 0.6;
  const dk = p.act?.kind === 'dunk' ? p.act.data : null;
  if (dk?.big && dk.style !== 'high' && p.act!.frame < 3) {
    // flying dunk: spin or flip in the air
    const D = 0.12 + 0.14 + 0.18;
    const u = Math.min(1, p.act!.t / (D * dk.scale));
    g.save(); g.translate(Math.round(x), Math.round(y - 38));
    if (dk.style === 'spin') g.scale(Math.cos(u * Math.PI * 4) >= 0 ? 1 : -1, 1);
    else g.rotate(-p.facing * u * Math.PI * 2);
    if (p.scale) g.scale(p.scale, p.scale);
    drawSprite(g, p.sheet, p.anim, p.frame, 0, 38, p.facing);
    g.restore();
  } else if (p.scale) {
    // giants (Tall Order) are drawn bigger, standing on the same spot
    g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(p.scale, p.scale);
    drawSprite(g, p.sheet, p.anim, p.frame, 0, 0, p.facing); g.restore();
  } else drawSprite(g, p.sheet, p.anim, p.frame, x, y, p.facing);
  g.globalAlpha = 1;
  if (p.dizzy > 0) {
    for (let i = 0; i < 3; i++) {
      const a = m.time * 6 + i * 2.1;
      star(g, x + Math.cos(a) * 12, y - 62 + Math.sin(a) * 3, 2, '#ffd23a');
    }
  }
  const ci = m.ctl.indexOf(p);
  if (ci >= 0 && m.phase !== 'over') {
    const ty = Math.round(y - 84 + Math.sin(m.time * 8 + ci) * 1.5);
    const tx = Math.round(x);
    const col = ci === 0 ? '#ffd23a' : '#ff98b4';
    g.fillStyle = INK; g.beginPath(); g.moveTo(tx - 6, ty - 1); g.lineTo(tx + 6, ty - 1); g.lineTo(tx, ty + 7); g.closePath(); g.fill();
    g.fillStyle = col;
    g.beginPath(); g.moveTo(tx - 4, ty); g.lineTo(tx + 4, ty); g.lineTo(tx, ty + 5); g.closePath(); g.fill();
    text(g, 'P' + (ci + 1), tx, ty - 7, 8, col);
  }
  if (p.buff && m.phase !== 'over') {
    const a = m.time * 7, col = STAR_INFO[p.buff as Star['kind']].colour;
    star(g, x + Math.cos(a) * 11, y - 70 + Math.sin(a) * 3, 2, col);
    star(g, x - Math.cos(a) * 11, y - 70 - Math.sin(a) * 3, 2, col);
  }
  if (p.energy >= 100 && m.phase !== 'over') {
    // ready glow: little sparkles around the feet
    const a = m.time * 5;
    star(g, x + Math.cos(a) * 14, y - 30 + Math.sin(a * 1.3) * 18, 2, p.def.colour);
    star(g, x - Math.cos(a) * 14, y - 30 - Math.sin(a * 1.3) * 18, 1, '#ffffff');
  }
}

function drawBall(g: CanvasRenderingContext2D, m: Match, cx: number, cy: number) {
  const b = m.ball;
  if (b.z < 0) {
    // burrowing: a moving dirt mound
    g.fillStyle = '#8c5434'; g.beginPath(); g.ellipse(Math.round(b.x - cx), Math.round(b.y - cy), 8, 4, 0, Math.PI, 0); g.fill();
    g.fillStyle = INK; g.fillRect(Math.round(b.x - cx - 8), Math.round(b.y - cy), 17, 1);
    return;
  }
  if (b.hidden) return;
  const x = Math.round(b.x - cx - 11), y = Math.round(b.y - b.z - cy - 11);
  if (b.shot?.special === 'bramble') {
    g.fillStyle = INK;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + b.spin; g.fillRect(Math.round(x + 11 + Math.cos(a) * 13) - 1, Math.round(y + 11 + Math.sin(a) * 13) - 1, 3, 3); }
    g.fillStyle = '#8c5434';
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + b.spin; g.fillRect(Math.round(x + 11 + Math.cos(a) * 13), Math.round(y + 11 + Math.sin(a) * 13), 1, 1); }
  }
  const sk = m.ballSkin;
  g.drawImage(sk === 6 ? BALLS[6] : sk === 7 ? BALLS[Math.floor(m.time * 8) % 6] : sk >= 8 ? BALLS[sk - 5] : IMG.ball, x, y);
}

function drawPart(g: CanvasRenderingContext2D, k: any, cx: number, cy: number) {
  const x = k.x - cx, y = k.y - k.z - cy, a = Math.max(0, k.life / k.max);
  g.globalAlpha = Math.min(1, a * 1.5);
  switch (k.kind) {
    case 'dust': g.fillStyle = k.colour; g.beginPath(); g.arc(Math.round(x), Math.round(y), k.size * (1.4 - a * 0.6), 0, Math.PI * 2); g.fill(); break;
    case 'star': star(g, x, y, Math.max(1, Math.round(k.size * a)), k.colour); break;
    case 'trail': { const s = Math.max(1, Math.round(k.size * a)); g.fillStyle = k.colour; g.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s); break; }
    case 'cloud': g.fillStyle = INK; g.beginPath(); g.arc(Math.round(x), Math.round(y), k.size + 1, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(Math.round(x), Math.round(y), k.size, 0, Math.PI * 2); g.fill(); break;
    case 'spike': g.fillStyle = k.colour; g.fillRect(Math.round(x), Math.round(y), 2, 2); break;
    case 'drop': g.fillStyle = k.colour; g.fillRect(Math.round(x), Math.round(y), 2, 2); break;
    case 'txt': text(g, k.text, Math.round(x), Math.round(y), 8, k.colour, 'center', INK, 3); break;
    case 'ring': { const r = 3 + (1 - a) * 12; g.strokeStyle = k.colour; g.lineWidth = 1; g.beginPath(); g.ellipse(Math.round(x), Math.round(y), r, r * 0.35, 0, 0, 7); g.stroke(); break; }
  }
  g.globalAlpha = 1;
}

function drawPops(g: CanvasRenderingContext2D, m: Match) {
  let i = 0;
  for (const q of m.pops) {
    const t = q.t;
    const sc = t < 0.12 ? 0.5 + t / 0.12 * 0.7 : t < 0.2 ? 1.2 - (t - 0.12) / 0.08 * 0.2 : 1;
    const size = (q.big ? 16 : 8) * 2;
    g.save();
    g.translate(VW / 2, 92 + i * 22 - (t > 0.8 ? (t - 0.8) * 60 : 0));
    g.scale(sc / 2, sc / 2);
    g.globalAlpha = t > 0.8 ? Math.max(0, 1 - (t - 0.8) / 0.3) : 1;
    text(g, q.text, 0, 0, size, q.colour, 'center', INK, 8);
    g.restore();
    i++;
  }
  g.globalAlpha = 1;
  const bn = m.banner;
  if (bn && !bn.face) {
    const t = bn.t;
    const k = t < 0.2 ? t / 0.2 : t > 1.3 ? Math.max(0, 1 - (t - 1.3) / 0.3) : 1;
    const h = Math.round(40 * k);
    g.fillStyle = INK; g.fillRect(0, 150 - h / 2 - 2, VW, h + 4);
    g.fillStyle = bn.colour; g.fillRect(0, 150 - h / 2, VW, h);
    if (k > 0.8) {
      const sx = (1 - Math.min(1, t / 0.3)) * 200;
      text(g, bn.text, VW / 2 + sx, 146, 16, '#ffffff', 'center', INK, 6);
      text(g, bn.sub, VW / 2 - sx, 164, 8, '#ffffff', 'center', INK, 3);
    }
  }
}

function fmtClock(s: number) {
  s = Math.max(0, Math.ceil(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function drawHud(g: CanvasRenderingContext2D, m: Match) {
  if (m.mode !== 'match') return drawMiniHud(g, m);
  g.fillStyle = INK; g.fillRect(0, 0, VW, 39);
  g.fillStyle = '#2d2139'; g.fillRect(0, 0, VW, 37);
  for (const team of [0, 1]) {
    const ps = m.players.filter(p => p.team === team);
    ps.forEach((p, i) => {
      const x = team === 0 ? 4 + i * 38 : VW - 4 - 36 - (2 - i) * 38;
      const ci = m.ctl.indexOf(p);
      g.fillStyle = p.hot && Math.floor(m.time * 6) % 2 ? '#ff7a20' : ci === 0 ? '#ffd23a' : ci === 1 ? '#ff98b4' : TEAMS[team].colour; g.fillRect(x - 1, 1, 38, 30);
      g.fillStyle = '#a6a2b6'; g.fillRect(x + 1, 3, 34, 26);
      g.drawImage(IMG[p.def.id + '-face'], 3, 4, 34, 26, x + 1, 3, 34, 26);
      // energy bar
      g.fillStyle = INK; g.fillRect(x - 1, 30, 38, 7);
      const full = p.energy >= 100;
      g.fillStyle = full ? (Math.floor(m.time * 8) % 2 ? '#ffffff' : p.def.colour) : '#ffd23a';
      g.fillRect(x, 31, Math.round(36 * p.energy / 100), 2);
      g.fillStyle = p.turboOn ? '#ffffff' : '#5cc0ff';
      g.fillRect(x, 34, Math.round(36 * p.turbo / 100), 2);
    });
  }
  // scores and clock
  const mid = VW / 2;
  text(g, String(m.score[0]), mid - 70, 16, 16, TEAMS[0].light);
  text(g, String(m.score[1]), mid + 70, 16, 16, TEAMS[1].light);
  for (const tm of [0, 1]) {
    const bx = tm ? mid + 70 : mid - 70;
    if (m.boost[tm] && Math.floor(m.time * 3) % 2) text(g, 'BOOST', bx, 31, 8, '#9cf08a', 'center', INK, 2);
    else text(g, m.s.names?.[tm] || TEAMS[tm].short, bx, 31, 8, m.s.nameColours?.[tm] || '#cbbdd6', 'center', INK, 2);
  }
  drawHype(g, m);
  drawChallenge(g, m);
  if (m.windy) drawWind(g, m);
  g.fillStyle = INK; g.fillRect(mid - 30, 2, 60, 32);
  text(g, m.overtime ? 'GOLD' : fmtClock(m.clock), mid, 12, 8, m.clock < 10 && !m.overtime ? '#ff8a7a' : '#ffffff', 'center', '', 0);
  const sc = Math.ceil(m.shotClock);
  text(g, String(Math.max(0, sc)), mid, 26, 8, sc <= 5 ? '#ff8a7a' : '#ffd23a', 'center', '', 0);
  // possession arrow
  g.fillStyle = '#ffd23a';
  const ax = m.possession === 0 ? mid - 36 : mid + 36;
  if (m.ball.state === 'held') { g.beginPath(); g.moveTo(ax, 14); g.lineTo(ax + (m.possession === 0 ? -5 : 5), 18); g.lineTo(ax, 22); g.fill(); }
}

export { CHARS };

// ---------------------------------------------------------------- new bits: stars, wind, meters, mini-games
function drawStar(g: CanvasRenderingContext2D, m: Match, st: Star, cx: number, cy: number) {
  const info = STAR_INFO[st.kind];
  const x = Math.round(st.x - cx), y = Math.round(st.y - cy);
  if (st.t > 7.5 && Math.floor(st.t * 8) % 2) return;     // blinks before it fades
  const bob = Math.sin(st.t * 4) * 2, z = 12 + bob;
  g.fillStyle = 'rgba(26,16,32,0.3)'; g.beginPath(); g.ellipse(x, y + 1, 8, 2.5, 0, 0, 7); g.fill();
  const gr = g.createRadialGradient(x, y - z, 1, x, y - z, 16);
  gr.addColorStop(0, info.colour + 'aa'); gr.addColorStop(1, info.colour + '00');
  g.fillStyle = gr; g.fillRect(x - 16, y - z - 16, 32, 32);
  const sp = Math.cos(st.t * 3);
  for (const [col, r] of [[INK, 10], [info.colour, 8]] as [string, number][]) {
    g.fillStyle = col; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr * sp, y - z + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }
  if (Math.abs(sp) > 0.5) text(g, info.letter, x, y - z + 1, 8, INK, 'center', '', 0);
}
function drawWind(g: CanvasRenderingContext2D, m: Match) {
  const x = VW / 2, y = 47, w = m.wind;
  g.fillStyle = 'rgba(26,16,32,0.6)'; g.fillRect(x - 40, y - 7, 80, 14);
  const len = Math.round(Math.abs(w) * 26);
  text(g, 'WIND', x - 26, y, 8, '#cbbdd6', 'center', '', 0);
  if (len < 3) { text(g, 'CALM', x + 14, y, 8, '#ffffff', 'center', '', 0); return; }
  const d = Math.sign(w), x0 = x + 14 - d * len / 2;
  g.fillStyle = Math.abs(w) > 0.6 ? '#ff8a7a' : '#b4e4ff';
  g.fillRect(Math.min(x0, x0 + d * len), y - 1, len, 3);
  const tip = x0 + d * len;
  g.beginPath(); g.moveTo(tip + d * 4, y + 0.5); g.lineTo(tip - d * 2, y - 4); g.lineTo(tip - d * 2, y + 5); g.fill();
}
function drawCourtMarks(g: CanvasRenderingContext2D, m: Match, cx: number, cy: number) {
  if (m.mode === 'match' || m.mode === 'dunk') return;
  const cur = m.mode === 'three' ? m.mini.rack : m.mini.spot;
  m.spots.forEach((sp, i) => {
    const x = Math.round(sp.x - cx), y = Math.round(sp.y - cy);
    const done = i < cur, now = i === cur;
    g.strokeStyle = done ? 'rgba(156,240,138,0.8)' : now ? (Math.floor(m.time * 4) % 2 ? '#ffd23a' : '#ffffff') : 'rgba(255,255,255,0.5)';
    g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 14, 5, 0, 0, 7); g.stroke();
    if (m.mode === 'around') text(g, String(i + 1), x, y + 12, 8, now ? '#ffd23a' : done ? '#9cf08a' : '#ffffff');
    if (m.mode === 'three' && i >= cur && m.phase !== 'over') {
      // the rack and the balls left on it
      const left = i === cur ? 5 - m.mini.ball - (m.ball.hidden ? 0 : 1) : 5;
      g.fillStyle = INK; g.fillRect(x + 14, y - 14, 34, 3); g.fillRect(x + 15, y - 12, 2, 12); g.fillRect(x + 45, y - 12, 2, 12);
      for (let k = 0; k < Math.max(0, left); k++) g.drawImage(k === left - 1 ? BALLS[6] : IMG.ball, x + 14 + k * 7, y - 21, 9, 9);
    }
  });
}
function drawMeter(g: CanvasRenderingContext2D, m: Match, cx: number, cy: number) {
  if ((m.mode !== 'three' && m.mode !== 'around') || m.phase !== 'play') return;
  const p = m.players[0];
  if (m.ball.holder !== p || p.act) return;
  const x = Math.round(p.x - cx), y = Math.round(p.y - cy - 94);
  g.fillStyle = INK; g.fillRect(x - 26, y - 4, 52, 8);
  g.fillStyle = '#ee3b3b'; g.fillRect(x - 25, y - 3, 50, 6);
  g.fillStyle = '#ffd23a'; g.fillRect(x - 12, y - 3, 25, 6);
  g.fillStyle = '#3cc35a'; g.fillRect(x - 4, y - 3, 8, 6);
  const mx = Math.round(x - 25 + m.meter() * 50);
  g.fillStyle = INK; g.fillRect(mx - 2, y - 7, 4, 14); g.fillStyle = '#ffffff'; g.fillRect(mx - 1, y - 6, 2, 12);
}
function drawMiniHud(g: CanvasRenderingContext2D, m: Match) {
  g.fillStyle = INK; g.fillRect(0, 0, VW, 39);
  g.fillStyle = '#2d2139'; g.fillRect(0, 0, VW, 37);
  const p = m.players[0];
  g.fillStyle = '#ffd23a'; g.fillRect(3, 1, 38, 30); g.fillStyle = '#a6a2b6'; g.fillRect(5, 3, 34, 26);
  g.drawImage(IMG[p.def.id + '-face'], 3, 4, 34, 26, 5, 3, 34, 26);
  g.fillStyle = INK; g.fillRect(3, 30, 38, 7); g.fillStyle = '#5cc0ff'; g.fillRect(4, 33, Math.round(36 * p.turbo / 100), 2);
  const name = m.mode === 'three' ? '3-POINT CONTEST' : m.mode === 'dunk' ? 'DUNK CONTEST' : 'AROUND THE CHALK';
  text(g, name, 52, 12, 8, '#cbbdd6', 'left', '', 0);
  const sub = m.mode === 'three' ? `RACK ${Math.min(5, m.mini.rack + 1)} OF 5` : m.mode === 'around' ? `SPOT ${Math.min(7, m.mini.spot + 1)} OF 7` : `DUNK ${Math.min(3, m.mini.attempt + 1)} OF 3`;
  text(g, sub, 52, 27, 8, '#ffffff', 'left', '', 0);
  text(g, 'SCORE', 330, 12, 8, '#cbbdd6', 'center', '', 0);
  text(g, String(m.mini.score), 330, 27, 16, '#ffd23a');
  g.fillStyle = INK; g.fillRect(VW - 92, 2, 86, 32);
  const tleft = m.mode === 'dunk' ? m.mini.attemptT : m.clock;
  text(g, m.mode === 'dunk' ? 'TIME' : 'CLOCK', VW - 49, 12, 8, '#cbbdd6', 'center', '', 0);
  text(g, String(Math.max(0, Math.ceil(tleft))), VW - 49, 26, 8, tleft < 5 ? '#ff8a7a' : '#ffffff', 'center', '', 0);
  if (m.mini.cards) {
    // the judges hold up their cards
    m.mini.cards.forEach((c, i) => {
      const k = Math.min(1, (2.4 - m.mini.cardsT) / 0.25 - i * 0.6);
      if (k <= 0) return;
      const x = VW / 2 - 90 + i * 90, y = 200 - Math.round(k * 20);
      g.fillStyle = INK; g.fillRect(x - 3, y + 36, 6, 30);
      g.fillStyle = INK; g.fillRect(x - 26, y - 4, 52, 44);
      g.fillStyle = '#fff6e6'; g.fillRect(x - 24, y - 2, 48, 40);
      text(g, String(c), x, y + 18, 16, c >= 9 ? '#ee3b3b' : INK, 'center', '', 0);
    });
    text(g, 'THE JUDGES SAY', VW / 2, 160, 8, '#ffd23a');
  }
}

// ---------------------------------------------------------------- round 2: 4-pt circle, hype, challenges, looks, replays
function drawFour(g: CanvasRenderingContext2D, m: Match, cx: number, cy: number) {
  const f = m.four;
  if (!f || m.mode !== 'match') return;
  if (f.t < 3 && Math.floor(f.t * 8) % 2) return;
  const x = Math.round(f.x - cx), y = Math.round(f.y - cy);
  g.strokeStyle = 'rgba(26,16,32,0.5)'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y + 1, 24, 11, 0, 0, 7); g.stroke();
  g.strokeStyle = Math.floor(m.time * 3) % 2 ? '#ff7a20' : '#ffd23a'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 24, 11, 0, 0, 7); g.stroke();
  text(g, '4', x, y + 1, 8, '#ffd23a');
}
function drawHype(g: CanvasRenderingContext2D, m: Match) {
  for (const t of [0, 1]) {
    const w = 96, x = t === 0 ? VW / 2 - 40 - w : VW / 2 + 40, y = 40;
    g.fillStyle = INK; g.fillRect(x - 1, y - 1, w + 2, 6);
    const fz = m.frenzy[t] > 0;
    const k = fz ? m.frenzy[t] / 10 : m.hype[t] / 100;
    g.fillStyle = fz ? ['#ff98b4', '#ffd23a', '#5cc0ff', '#9cf08a'][Math.floor(m.time * 10) % 4] : '#ff98b4';
    const fw = Math.round(w * k);
    g.fillRect(t === 0 ? x + w - fw : x, y, fw, 4);
    if (fz) text(g, 'FRENZY!', x + w / 2, y + 10, 8, '#ff98b4', 'center', INK, 2);
  }
}
function drawChallenge(g: CanvasRenderingContext2D, m: Match) {
  const c = m.chal;
  if (!c || m.phase === 'over') return;
  const y = m.windy ? 64 : 54;
  const s = `CROWD CHALLENGE: ${c.c.text}  ${Math.ceil(c.t)}`;
  const w = s.length * 8 + 12;
  g.fillStyle = 'rgba(26,16,32,0.75)'; g.fillRect(VW / 2 - w / 2, y - 7, w, 14);
  text(g, s, VW / 2, y, 8, c.t < 5 && Math.floor(m.time * 4) % 2 ? '#ff8a7a' : '#9cf08a', 'center', '', 0);
}
function drawLook(g: CanvasRenderingContext2D, m: Match) {
  if (m.frenzy.some(f => f > 0)) {
    // frenzy: the whole court glows at the edges
    const a = 0.25 + 0.15 * Math.sin(m.time * 10);
    g.strokeStyle = `rgba(255,152,180,${a})`; g.lineWidth = 8; g.strokeRect(4, 44, VW - 8, VH - 48);
  }
  if (m.s.look === 'sunset') {
    const gr = g.createLinearGradient(0, 0, 0, VH);
    gr.addColorStop(0, 'rgba(255,120,60,0.32)'); gr.addColorStop(0.6, 'rgba(255,90,90,0.16)'); gr.addColorStop(1, 'rgba(120,40,120,0.22)');
    g.fillStyle = gr; g.fillRect(0, 0, VW, VH);
  } else if (m.s.look === 'snow') {
    g.fillStyle = 'rgba(220,235,255,0.10)'; g.fillRect(0, 0, VW, VH);
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 70; i++) {
      const sp = 18 + (i * 37) % 26, x = ((i * 97) + Math.sin(m.time + i) * 12) % VW, y = ((i * 53) + m.time * sp) % VH;
      g.fillRect(Math.round(x), Math.round(y), i % 3 ? 1 : 2, i % 3 ? 1 : 2);
    }
  }
}
/** draws one recorded frame of a replay, putting the live match back afterwards */
export function drawReplay(g: CanvasRenderingContext2D, m: Match, f: Frame, caption: string, colour: string, k: number) {
  const keep = m.players.map(p => ({ x: p.x, y: p.y, z: p.z, anim: p.anim, frame: p.frame, facing: p.facing, act: p.act }));
  const b = m.ball, kb = { x: b.x, y: b.y, z: b.z, hidden: b.hidden, state: b.state };
  const kx = { parts: m.parts, bursts: m.bursts, stars: m.stars, four: m.four, flash: m.flash, shake: m.shake, zoom: m.zoom, time: m.time, rim: m.rimShake, net: m.net };
  f.ps.forEach((q, i) => { const p = m.players[i]; if (!p) return; p.x = q.x; p.y = q.y; p.z = q.z; p.anim = q.anim as any; p.frame = q.frame; p.facing = q.facing; p.act = q.act; });
  b.x = f.b.x; b.y = f.b.y; b.z = f.b.z; b.hidden = f.b.hidden; b.state = f.b.state as any;
  m.parts = []; m.bursts = []; m.stars = []; m.four = null; m.flash = 0; m.shake = 0; m.zoom = 0; m.time = f.time; m.rimShake = f.rim; m.net = f.net;
  drawWorld(g, m, Math.round(f.cam.x), Math.round(f.cam.y));
  m.players.forEach((p, i) => Object.assign(p, keep[i]));
  Object.assign(b, kb);
  Object.assign(m, { parts: kx.parts, bursts: kx.bursts, stars: kx.stars, four: kx.four, flash: kx.flash, shake: kx.shake, zoom: kx.zoom, time: kx.time, rimShake: kx.rim, net: kx.net });
  // TV-style letterbox and caption
  g.fillStyle = INK; g.fillRect(0, 0, VW, 26); g.fillRect(0, VH - 30, VW, 30);
  if (Math.floor(k * 4) % 2) { g.fillStyle = '#ee3b3b'; g.beginPath(); g.arc(16, 13, 4, 0, 7); g.fill(); }
  text(g, 'REPLAY', 26, 13, 8, '#ffffff', 'left', '', 0);
  text(g, caption, VW / 2, VH - 15, 8, colour);
  text(g, 'ANY BUTTON: SKIP', VW - 8, 13, 8, '#8a7c98', 'right', '', 0);
}
