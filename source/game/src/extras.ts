// Round-2 gameplay loop: shop, daily challenge, crowd challenges, levels, rival teams,
// King of the Court and replays. Data and small helpers live here; hooks are in match/main.

// ---------------------------------------------------------------- shop
export type ShopKind = 'ball' | 'kit' | 'trail' | 'celeb' | 'look';
export interface ShopItem { id: string; kind: ShopKind; name: string; price: number; desc: string; colour: string }
export const SHOP: ShopItem[] = [
  { id: 'ball-green', kind: 'ball', name: 'GREEN BALL', price: 80, desc: 'A lime green ball', colour: '#3cc35a' },
  { id: 'ball-sky', kind: 'ball', name: 'SKY BALL', price: 80, desc: 'A sky blue ball', colour: '#5cc0ff' },
  { id: 'ball-purple', kind: 'ball', name: 'PURPLE BALL', price: 80, desc: 'A purple ball', colour: '#9a5ce8' },
  { id: 'ball-gold', kind: 'ball', name: 'GOLD BALL', price: 300, desc: 'Shiny gold (or collect 8 stickers)', colour: '#ffd23a' },
  { id: 'ball-rainbow', kind: 'ball', name: 'RAINBOW BALL', price: 500, desc: 'Every colour (or 16 stickers)', colour: '#ff98b4' },
  { id: 'kit-away', kind: 'kit', name: 'AWAY KITS', price: 150, desc: 'White and purple (or win 3)', colour: '#f4f0f4' },
  { id: 'kit-champ', kind: 'kit', name: 'CHAMPION KITS', price: 600, desc: 'Gold kits (or win the Cup)', colour: '#ffd23a' },
  { id: 'trail-fire', kind: 'trail', name: 'FIRE TRAIL', price: 120, desc: 'Flames behind you on turbo', colour: '#ff7a20' },
  { id: 'trail-stars', kind: 'trail', name: 'STAR TRAIL', price: 120, desc: 'Stars behind you on turbo', colour: '#ffd23a' },
  { id: 'trail-rainbow', kind: 'trail', name: 'RAINBOW TRAIL', price: 200, desc: 'A rainbow behind you on turbo', colour: '#ff98b4' },
  { id: 'celeb-confetti', kind: 'celeb', name: 'CONFETTI', price: 100, desc: 'Confetti when your team scores', colour: '#9cf08a' },
  { id: 'celeb-fireworks', kind: 'celeb', name: 'FIREWORKS', price: 180, desc: 'Fireworks when your team scores', colour: '#ff8a7a' },
  { id: 'celeb-chalk', kind: 'celeb', name: 'CHALK CLOUD', price: 100, desc: 'A puff of coloured chalk', colour: '#b4e4ff' },
  { id: 'look-sunset', kind: 'look', name: 'SUNSET COURTS', price: 250, desc: 'New time of day: sunset', colour: '#ff9a40' },
  { id: 'look-snow', kind: 'look', name: 'SNOW DAY', price: 250, desc: 'New weather: falling snow', colour: '#ffffff' },
];
export const KIND_NAMES: Record<ShopKind, string> = { ball: 'BALLS', kit: 'KITS', trail: 'TURBO TRAILS', celeb: 'SCORE PARTY', look: 'COURTS' };

// ---------------------------------------------------------------- player levels
export const LEVEL_XP = [60, 160, 320, 540, 820];
export function levelOf(xp: number) { let l = 0; while (l < 5 && xp >= LEVEL_XP[l]) l++; return l; }

// ---------------------------------------------------------------- rival teams with tricks
export type Trick = 'none' | 'speed' | 'twins' | 'giants' | 'allstars';
export interface Rival { id: string; name: string; short: string; lineup: string[]; kit: number; trick: Trick; blurb: string; colour: string }
// kit numbers index KITS in assets.ts (3 lime, 4 pink, 5 teal)
export const RIVALS: Rival[] = [
  { id: 'zoom', name: 'ZOOM CREW', short: 'ZOOM', lineup: ['tess', 'pip', 'rafi'], kit: 3, trick: 'speed', blurb: 'Super fast, never run out of turbo', colour: '#9cf08a' },
  { id: 'twins', name: 'DOUBLE TROUBLE', short: 'TWINS', lineup: ['juno', 'juno', 'moss'], kit: 4, trick: 'twins', blurb: 'The twins swap places to lose you', colour: '#ff98b4' },
  { id: 'tall', name: 'TALL ORDER', short: 'TALL', lineup: ['moss', 'bramble', 'rafi'], kit: 5, trick: 'giants', blurb: 'Giants: they block everything', colour: '#5cc0ff' },
  { id: 'stars', name: 'ALL-STARS', short: 'STARS', lineup: ['fen', 'ziggy', 'tess'], kit: 2, trick: 'allstars', blurb: 'The best of everyone, on Hard', colour: '#ffd23a' },
];
export const rivalById = (id: string) => RIVALS.find(r => r.id === id);

// ---------------------------------------------------------------- King of the Court ladder
export interface Rung { rival: string | null; diff: number; stage: number; night: boolean }
// null rival = the other normal team
export const KOTC: Rung[] = [
  { rival: null, diff: 0, stage: 0, night: false },
  { rival: 'zoom', diff: 1, stage: 1, night: false },
  { rival: 'twins', diff: 1, stage: 2, night: false },
  { rival: 'tall', diff: 1, stage: 0, night: true },
  { rival: 'stars', diff: 2, stage: 1, night: true },
];
export const KOTC_TARGET = 11;

// ---------------------------------------------------------------- daily challenge
export interface Daily { id: string; name: string; blurb: string; stage: number; night: boolean; diff: number; rival?: string; twist: string }
export const DAILIES: Daily[] = [
  { id: 'gale', name: 'GALE FORCE', blurb: 'A huge wind on the roof. Shoot with it!', stage: 1, night: false, diff: 1, twist: 'gale' },
  { id: 'dunkday', name: 'DUNK DAY', blurb: 'Dunks are worth 3 today', stage: 0, night: false, diff: 1, twist: 'dunk3' },
  { id: 'storm', name: 'STAR STORM', blurb: 'Chalk stars rain down all game', stage: 2, night: false, diff: 1, twist: 'stars' },
  { id: 'fever', name: 'FOUR FEVER', blurb: '4-point circles keep popping up', stage: 0, night: true, diff: 1, twist: 'four' },
  { id: 'giants', name: 'GIANT SLAYERS', blurb: 'Beat Tall Order on Hard', stage: 2, night: true, diff: 2, rival: 'tall', twist: 'none' },
  { id: 'speed', name: 'CATCH THEM', blurb: 'Beat the Zoom Crew', stage: 1, night: true, diff: 1, rival: 'zoom', twist: 'none' },
  { id: 'frenzy', name: 'FRENZY NIGHT', blurb: 'The hype meter fills twice as fast', stage: 2, night: true, diff: 2, twist: 'hype2' },
];
export function todayKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export function dailyFor(key: string) {
  let h = 7; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { daily: DAILIES[h % DAILIES.length], starter: ['pip', 'bramble', 'moss', 'juno', 'rafi', 'tess'][(h >> 4) % 6] };
}
export function yesterdayKey() { const d = new Date(); d.setDate(d.getDate() - 1); return todayKey(d); }

// ---------------------------------------------------------------- crowd challenges
export interface Challenge { id: string; text: string; time: number }
export const CHALLENGES: Challenge[] = [
  { id: 'dunk', text: 'DUNK IT', time: 22 },
  { id: 'three', text: 'HIT A THREE', time: 25 },
  { id: 'steal', text: 'MAKE A STEAL', time: 18 },
  { id: 'block', text: 'BLOCK A SHOT', time: 25 },
  { id: 'assist', text: 'SCORE FROM A PASS', time: 22 },
  { id: 'score', text: 'SCORE NEXT', time: 16 },
  { id: 'oop', text: 'ALLEY-OOP!', time: 30 },
];

// ---------------------------------------------------------------- replays
export interface PFrame { x: number; y: number; z: number; anim: string; frame: number; facing: number; act: any }
export interface Frame { ps: PFrame[]; b: { x: number; y: number; z: number; hidden?: boolean; state: string }; cam: { x: number; y: number }; time: number; rim: number[]; net: { s: number; t: number }[] }
export interface Clip { frames: Frame[]; value: number; caption: string; colour: string; at: number }
