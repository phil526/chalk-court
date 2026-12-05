import pip from '../assets/pip.png';
import bramble from '../assets/bramble.png';
import moss from '../assets/moss.png';
import juno from '../assets/juno.png';
import rafi from '../assets/rafi.png';
import tess from '../assets/tess.png';
import pipF from '../assets/pip-face.png';
import brambleF from '../assets/bramble-face.png';
import mossF from '../assets/moss-face.png';
import junoF from '../assets/juno-face.png';
import rafiF from '../assets/rafi-face.png';
import tessF from '../assets/tess-face.png';
import ballPng from '../assets/ball.png';
import hoopBack from '../assets/hoop-back.png';
import hoopFront from '../assets/hoop-front.png';
import stPlay from '../assets/stage-playground.png';
import stRoof from '../assets/stage-rooftop.png';
import stPier from '../assets/stage-pier.png';
import x_0 from '../assets/pip-super.png';
import x_1 from '../assets/bramble-super.png';
import x_2 from '../assets/moss-super.png';
import x_3 from '../assets/juno-super.png';
import x_4 from '../assets/rafi-super.png';
import x_5 from '../assets/tess-super.png';
import x_6 from '../assets/stage-playground-night.png';
import x_7 from '../assets/crowd-playground.png';
import x_8 from '../assets/stage-rooftop-night.png';
import x_9 from '../assets/crowd-rooftop.png';
import x_10 from '../assets/stage-pier-night.png';
import x_11 from '../assets/crowd-pier.png';
import x_12 from '../assets/stage-rooftop-sky.png';
import x_13 from '../assets/stage-rooftop-night-sky.png';
import x_14 from '../assets/stage-pier-sky.png';
import x_15 from '../assets/stage-pier-night-sky.png';
import x_16 from '../assets/cloud-a.png';
import x_17 from '../assets/cloud-b.png';
import x_18 from '../assets/boat.png';
import x_19 from '../assets/hoop-rim.png';
import fen from '../assets/fen.png';
import ziggy from '../assets/ziggy.png';
import fenF from '../assets/fen-face.png';
import ziggyF from '../assets/ziggy-face.png';
import fenS from '../assets/fen-super.png';
import ziggyS from '../assets/ziggy-super.png';
import sheetsJson from '../assets/sheets.json';
import stagesJson from '../assets/stages.json';

export type AnimName = 'idle' | 'run' | 'dribble' | 'shoot' | 'pass' | 'block' | 'celebrate' | 'steal' | 'dunk' | 'fall' | 'special' | 'guard' | 'shove' | 'dribblerun' | 'skid' | 'catch' | 'taunt';
export interface AnimMeta { row: number; frames: number; lift: number[]; ball: ([number, number] | null)[] }
export const SHEETS: { cell: [number, number]; feet: [number, number]; cols: number; anims: Record<AnimName, AnimMeta> } = sheetsJson as any;

export interface Hazard { kind: 'puddle' | 'sand'; x: number; y: number; rx: number; ry: number }
export interface StageMeta { id: string; name: string; w: number; h: number; court: [number, number, number, number]; hazards: Hazard[]; blurb: string;
  sky: boolean; skyH?: number; crowd: { y: number; xs: number[] }; windows?: number[][]; bulbs?: number[][]; trees?: number[][]; lamps: number[]; sea?: number[]; boat?: number[]; lighthouse?: number[] }
export const STAGES: StageMeta[] = stagesJson as any;

export interface CharDef {
  id: string; name: string; team: 0 | 1; speed: number; shoot: number; three: number; dunk: number; steal: number; block: number;
  special: string; colour: string; kit: string; hidden?: boolean;
}
export const CHARS: CharDef[] = [
  { id: 'pip', name: 'Pip', team: 0, speed: 1.15, shoot: 0.55, three: 0.45, dunk: 0.8, steal: 0.7, block: 0.4, special: 'CARROT ROCKET', colour: '#ff7a20', kit: 'blue' },
  { id: 'bramble', name: 'Bramble', team: 0, speed: 1.0, shoot: 0.5, three: 0.3, dunk: 0.6, steal: 0.95, block: 0.7, special: 'SPIKE BALL', colour: '#8c5434', kit: 'orange' },
  { id: 'moss', name: 'Moss', team: 0, speed: 0.88, shoot: 0.6, three: 0.75, dunk: 0.3, steal: 0.5, block: 0.6, special: 'BURROW SHOT', colour: '#9a5ce8', kit: 'purple' },
  { id: 'juno', name: 'Juno', team: 1, speed: 1.15, shoot: 0.55, three: 0.45, dunk: 0.5, steal: 0.8, block: 0.4, special: 'CHALK RAINBOW', colour: '#3cc35a', kit: 'green' },
  { id: 'rafi', name: 'Rafi', team: 1, speed: 1.0, shoot: 0.55, three: 0.4, dunk: 0.95, steal: 0.5, block: 0.9, special: 'SKY HOOK', colour: '#5cc0ff', kit: 'sky' },
  { id: 'tess', name: 'Tess', team: 1, speed: 1.05, shoot: 0.6, three: 0.6, dunk: 0.4, steal: 0.7, block: 0.5, special: 'STAR SHOT', colour: '#ee3b3b', kit: 'red' },
  { id: 'fen', name: 'Fen', team: 0, speed: 1.1, shoot: 0.62, three: 0.6, dunk: 0.7, steal: 0.8, block: 0.5, special: 'TAIL SPIN', colour: '#ff9a40', kit: 'green', hidden: true },
  { id: 'ziggy', name: 'Ziggy', team: 1, speed: 1.12, shoot: 0.6, three: 0.7, dunk: 0.65, steal: 0.7, block: 0.55, special: 'ZIGZAG ZAP', colour: '#ffd23a', kit: 'orange', hidden: true },
];
export const charById = (id: string) => CHARS.find(c => c.id === id)!;
// kit colours: [light, base, dark] for each cloth material
export const MAT: Record<string, [string, string, string]> = {
  blue: ['#7ab4ff', '#2f6fe0', '#1e45a8'], orange: ['#ffb070', '#ff7a20', '#c84e10'], purple: ['#d4a8ff', '#9a5ce8', '#6a34b0'],
  green: ['#9cf08a', '#3cc35a', '#1f8a48'], sky: ['#b4e4ff', '#5cc0ff', '#2c88d8'], red: ['#ff8a7a', '#ee3b3b', '#b02238'],
  yellow: ['#fff6a0', '#ffd23a', '#e09a1a'], white: ['#ffffff', '#f4f0f4', '#c4bcd0'],
  ball: ['#ffb070', '#ff8030', '#c85418'], pink: ['#ffd0dc', '#ff98b4', '#e0607e'],
};
// kits by team: 0 home, 1 away, 2 champion gold
export const KITS = [
  { name: 'HOME', mat: [null, null] as (string | null)[] },
  { name: 'AWAY', mat: ['white', 'purple'] },
  { name: 'CHAMPION', mat: ['yellow', 'yellow'] },
  // rival team kits (King of the Court, daily challenges)
  { name: 'LIME', mat: ['green', 'green'] },
  { name: 'PINK', mat: ['pink', 'pink'] },
  { name: 'TEAL', mat: ['sky', 'sky'] },
];
function hex(h: string) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
export function recolour(img: CanvasImageSource & { width: number; height: number }, from: [string, string, string], to: [string, string, string]): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d')!; g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
  const f = from.map(hex), t = to.map(hex);
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    for (let k = 0; k < 3; k++) if (px[i] === f[k][0] && px[i + 1] === f[k][1] && px[i + 2] === f[k][2]) { px[i] = t[k][0]; px[i + 1] = t[k][1]; px[i + 2] = t[k][2]; break; }
  }
  g.putImageData(d, 0, 0); return c;
}
// sheet key for a character in a kit; builds the recoloured sheet (and its mirror) on first use
export function sheetFor(id: string, kit: number): string {
  const c = charById(id);
  const to = KITS[kit]?.mat[c.team];
  if (!kit || !to || to === c.kit) return id;
  const key = `${id}@${kit}`;
  if (!IMG[key]) { const cv = recolour(IMG[id], MAT[c.kit], MAT[to]); (IMG as any)[key] = cv; FLIP[key] = flipped(cv as any); }
  return key;
}
export const BALL_SKINS = ['NORMAL', 'GOLD', 'RAINBOW', 'GREEN', 'SKY', 'PURPLE'];
export const TEAMS = [
  { name: 'Burrow Bunch', short: 'BURROW', colour: '#2f6fe0', light: '#7ab4ff' },
  { name: 'Chalk Gang', short: 'CHALK', colour: '#ee3b3b', light: '#ff8a7a' },
];

const SRC: Record<string, string> = {
  pip, bramble, moss, juno, rafi, tess, fen, ziggy, 'fen-face': fenF, 'ziggy-face': ziggyF, 'fen-super': fenS, 'ziggy-super': ziggyS,
  'pip-face': pipF, 'bramble-face': brambleF, 'moss-face': mossF, 'juno-face': junoF, 'rafi-face': rafiF, 'tess-face': tessF,
  ball: ballPng, 'hoop-back': hoopBack, 'hoop-front': hoopFront,
  'stage-playground': stPlay, 'stage-rooftop': stRoof, 'stage-pier': stPier,
  'pip-super': x_0,
  'bramble-super': x_1,
  'moss-super': x_2,
  'juno-super': x_3,
  'rafi-super': x_4,
  'tess-super': x_5,
  'stage-playground-night': x_6,
  'crowd-playground': x_7,
  'stage-rooftop-night': x_8,
  'crowd-rooftop': x_9,
  'stage-pier-night': x_10,
  'crowd-pier': x_11,
  'stage-rooftop-sky': x_12,
  'stage-rooftop-night-sky': x_13,
  'stage-pier-sky': x_14,
  'stage-pier-night-sky': x_15,
  'cloud-a': x_16,
  'cloud-b': x_17,
  'boat': x_18,
  'hoop-rim': x_19,
};
export const IMG: Record<string, HTMLImageElement> = {};
export const BALLS: HTMLCanvasElement[] = [];
export const FLIP: Record<string, HTMLCanvasElement> = {};

function flipped(img: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  // mirror each 64px cell in place, so cell indexes stay the same
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d')!;
  const cw = SHEETS.cell[0];
  for (let i = 0; i * cw < img.width; i++) {
    g.save(); g.translate(i * cw + cw, 0); g.scale(-1, 1);
    g.drawImage(img, i * cw, 0, cw, img.height, 0, 0, cw, img.height);
    g.restore();
  }
  return c;
}

export async function loadAssets() {
  await Promise.all(Object.entries(SRC).map(([k, src]) => new Promise<void>((res, rej) => {
    const im = new Image();
    im.onload = () => { IMG[k] = im; res(); };
    im.onerror = rej;
    im.src = src;
  })));
  for (const c of CHARS) FLIP[c.id] = flipped(IMG[c.id]);
  const hb = document.createElement('canvas'); hb.width = 64; hb.height = 128;
  const hf = document.createElement('canvas'); hf.width = 64; hf.height = 128;
  for (const [cv, k] of [[hb, 'hoop-back'], [hf, 'hoop-front']] as const) {
    const g = cv.getContext('2d')!; g.translate(64, 0); g.scale(-1, 1); g.drawImage(IMG[k], 0, 0);
  }
  FLIP['hoop-back'] = hb; FLIP['hoop-front'] = hf;
  const hr = document.createElement('canvas'); hr.width = 64; hr.height = 128;
  { const g = hr.getContext('2d')!; g.translate(64, 0); g.scale(-1, 1); g.drawImage(IMG['hoop-rim'], 0, 0); }
  FLIP['hoop-rim'] = hr;
  for (const st of ['playground', 'rooftop', 'pier']) {
    const im = IMG['crowd-' + st];
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const g = c.getContext('2d')!; g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(16,16,52,0.5)'; g.fillRect(0, 0, c.width, c.height);
    FLIP['crowd-' + st + '-night'] = c;
  }
  // ball skins: 0..5 rainbow hues, 6 gold
  for (const m of ['red', 'orange', 'yellow', 'green', 'sky', 'purple']) BALLS.push(recolour(IMG.ball, MAT.ball, MAT[m]));
  BALLS.push(recolour(IMG.ball, MAT.ball, ['#fff6a0', '#ffd23a', '#c88a10']));
}
