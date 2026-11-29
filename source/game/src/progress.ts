// Saved progress: stickers, records, unlocks, mini-game bests, Chalk Cup run.
export interface Sticker { id: string; name: string; desc: string; icon: string; colour: string }
export const STICKERS: Sticker[] = [
  { id: 'win', name: 'FIRST WIN', desc: 'Win a match', icon: 'trophy', colour: '#ffd23a' },
  { id: 'steals', name: 'PICKPOCKET', desc: '6 team steals in one match', icon: 'hand', colour: '#3cc35a' },
  { id: 'blocks', name: 'NOT IN MY HOUSE', desc: '4 team blocks in one match', icon: 'wall', colour: '#5cc0ff' },
  { id: 'oop', name: 'ALLEY-OOP', desc: 'Score an alley-oop', icon: 'oop', colour: '#ff98b4' },
  { id: 'fly', name: 'FREQUENT FLYER', desc: 'Score a flying dunk', icon: 'wing', colour: '#ff7a20' },
  { id: 'super', name: 'SUPER STAR', desc: 'Score a super shot', icon: 'star', colour: '#9a5ce8' },
  { id: 'hot', name: 'RED HOT', desc: 'Make 3 baskets in a row', icon: 'fire', colour: '#ee3b3b' },
  { id: 'rout', name: 'BLOWOUT', desc: 'Win by 10 or more', icon: 'ten', colour: '#ffd23a' },
  { id: 'golden', name: 'GOLDEN TOUCH', desc: 'Win with a golden basket', icon: 'coin', colour: '#ffd23a' },
  { id: 'night', name: 'NIGHT OWL', desc: 'Win a night game', icon: 'moon', colour: '#7ab4ff' },
  { id: 'tour', name: 'WORLD TOUR', desc: 'Win on all three courts', icon: 'map', colour: '#3cc35a' },
  { id: 'hard', name: 'TOUGH COOKIE', desc: 'Win a match on Hard', icon: 'skull', colour: '#ee3b3b' },
  { id: 'stars', name: 'STAR CATCHER', desc: 'Grab 3 chalk stars in a match', icon: 'chalkstar', colour: '#ffd23a' },
  { id: 'splash', name: 'SPLASH!', desc: 'Slip in a rooftop puddle', icon: 'drop', colour: '#5cc0ff' },
  { id: 'wind', name: 'WIND WALKER', desc: 'Make a 3 into a strong wind', icon: 'windy', colour: '#b4e4ff' },
  { id: 'coop', name: 'TEAMWORK', desc: 'Win a 2-player co-op match', icon: 'two', colour: '#3cc35a' },
  { id: 'versus', name: 'RIVALS', desc: 'Play a 2-player versus match', icon: 'vs', colour: '#ff98b4' },
  { id: 'three', name: 'SHARPSHOOTER', desc: 'Score 15+ in the 3-point contest', icon: 'target', colour: '#ff7a20' },
  { id: 'dunk', name: 'PERFECT TENS', desc: 'Score 75+ in the dunk contest', icon: 'cards', colour: '#ee3b3b' },
  { id: 'around', name: 'ROUND TRIP', desc: 'Clear all 7 spots in Around the Chalk', icon: 'seven', colour: '#9a5ce8' },
  { id: 'cup', name: 'CHAMPIONS', desc: 'Win the Chalk Cup', icon: 'cup', colour: '#ffd23a' },
  { id: 'comeback', name: 'COMEBACK KID', desc: 'Win after being 8 points down', icon: 'arrow', colour: '#3cc35a' },
  { id: 'potm', name: 'ALL-ROUNDER', desc: 'Player of the match with 4 different players', icon: 'medal', colour: '#ffd23a' },
  { id: 'buzzer', name: 'BUZZER BEATER', desc: 'Score with under 2 seconds left', icon: 'clock', colour: '#ff8a7a' },
  { id: 'frenzy', name: 'CHALK FRENZY', desc: 'Fill the hype meter', icon: 'fire', colour: '#ff98b4' },
  { id: 'four', name: 'FOUR!', desc: 'Score from a 4-point circle', icon: 'target', colour: '#ff7a20' },
  { id: 'play', name: 'PLAYMAKER', desc: 'Call a play', icon: 'arrow', colour: '#5cc0ff' },
  { id: 'crowd', name: 'CROWD PLEASER', desc: 'Clear 3 crowd challenges in a match', icon: 'star', colour: '#9cf08a' },
  { id: 'daily', name: 'DAILY DOER', desc: 'Win a daily challenge', icon: 'clock', colour: '#ffd23a' },
  { id: 'king', name: 'KING OF THE COURT', desc: 'Beat all 5 teams in a row', icon: 'cup', colour: '#9a5ce8' },
  { id: 'shop', name: 'SHOPPER', desc: 'Buy something in the shop', icon: 'coin', colour: '#ffd23a' },
  { id: 'max', name: 'MAXED OUT', desc: 'Get a player to level 5', icon: 'medal', colour: '#ff7a20' },
];

export interface Records { mostPts: number; mostPtsBy: string; biggestWin: number; bestStreak: number; mostSteals: number; mostDunks: number }
export interface CupRun { team: number; starter: string; round: number; continues: number; kit: number }
export interface Progress {
  stickers: string[]; wins: number; games: number; streak: number; records: Records;
  stagesWon: number[]; potm: string[]; cupWins: [number, number];
  mini: { three: number; dunk: number; around: number };
  cup: CupRun | null; seen: string[];
  coins: number; owned: string[]; equip: { trail: string; celeb: string };
  xp: Record<string, number>; daily: { last: string; won: string; streak: number }; kotc: { best: number; run: number; rung: number; lap: number };
}
const KEY = 'chalkcourt.progress';
function fresh(): Progress {
  return {
    stickers: [], wins: 0, games: 0, streak: 0,
    records: { mostPts: 0, mostPtsBy: '', biggestWin: 0, bestStreak: 0, mostSteals: 0, mostDunks: 0 },
    stagesWon: [], potm: [], cupWins: [0, 0], mini: { three: 0, dunk: 0, around: 0 }, cup: null, seen: [],
    coins: 0, owned: [], equip: { trail: '', celeb: '' }, xp: {}, daily: { last: '', won: '', streak: 0 }, kotc: { best: 0, run: 0, rung: 0, lap: 0 },
  };
}
export const prog: Progress = fresh();
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  Object.assign(prog, saved);
  prog.records = { ...fresh().records, ...(saved.records || {}) };
  prog.mini = { ...fresh().mini, ...(saved.mini || {}) };
  prog.equip = { ...fresh().equip, ...(saved.equip || {}) };
  prog.daily = { ...fresh().daily, ...(saved.daily || {}) };
  prog.kotc = { ...fresh().kotc, ...(saved.kotc || {}) };
} catch { }
export function saveProg() { try { localStorage.setItem(KEY, JSON.stringify(prog)); } catch { } }

// new stickers earned since the last call (shown on the results screen)
export const fresh_ = { stickers: [] as string[], unlocks: [] as string[], coins: 0, levels: [] as string[] };
export const owns = (id: string) => prog.owned.includes(id);
export function addCoins(n: number) { n = Math.round(n); if (n <= 0) return; prog.coins += n; fresh_.coins += n; saveProg(); }
export function award(id: string) {
  if (prog.stickers.includes(id)) return;
  prog.stickers.push(id); fresh_.stickers.push(id); prog.coins += 25; fresh_.coins += 25; saveProg();
  checkUnlocks();
}

export interface Unlock { id: string; name: string; how: string; has: () => boolean }
export const UNLOCKS: Unlock[] = [
  { id: 'away', name: 'AWAY KITS', how: 'Win 3 matches', has: () => prog.wins >= 3 || owns('kit-away') },
  { id: 'champ', name: 'CHAMPION KITS', how: 'Win the Chalk Cup', has: () => prog.cupWins[0] + prog.cupWins[1] > 0 || owns('kit-champ') },
  { id: 'ziggy', name: 'ZIGGY (CHALK GANG)', how: 'Win the Cup with Burrow Bunch', has: () => prog.cupWins[0] > 0 },
  { id: 'fen', name: 'FEN (BURROW BUNCH)', how: 'Win the Cup with Chalk Gang', has: () => prog.cupWins[1] > 0 },
  { id: 'gold', name: 'GOLD BALL', how: 'Collect 8 stickers', has: () => prog.stickers.length >= 8 || owns('ball-gold') },
  { id: 'rainbow', name: 'RAINBOW BALL', how: 'Collect 16 stickers', has: () => prog.stickers.length >= 16 || owns('ball-rainbow') },
];
export const unlocked = (id: string) => !!UNLOCKS.find(u => u.id === id)?.has() || /[?&]unlockall/.test(location.search);
export function checkUnlocks() {
  for (const u of UNLOCKS) if (u.has() && !prog.seen.includes(u.id)) { prog.seen.push(u.id); fresh_.unlocks.push(u.id); }
  saveProg();
}

// Chalk Cup rounds
export interface CupRound { name: string; stage: number; night: boolean; diff: number; twist: string; stars?: number; mystery?: boolean }
export const CUP: CupRound[] = [
  { name: 'FIRST ROUND', stage: 0, night: false, diff: 0, twist: 'A friendly start at the school yard' },
  { name: 'SECOND ROUND', stage: 1, night: false, diff: 1, twist: 'Windy on the roof: mind your long shots' },
  { name: 'QUARTER-FINAL', stage: 2, night: false, diff: 1, twist: 'Star shower: extra chalk stars', stars: 2.2 },
  { name: 'SEMI-FINAL', stage: 1, night: true, diff: 2, twist: 'Under the lights on Hard' },
  { name: 'FINAL', stage: 2, night: true, diff: 2, twist: 'A mystery player joins the rivals', mystery: true },
];
