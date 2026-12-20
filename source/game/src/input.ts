// Keyboard, gamepads and touch merged into one or two virtual pads.
export interface Pad { x: number; y: number; a: boolean; b: boolean; c: boolean; t: boolean; start: boolean; back: boolean; pause: boolean; up: boolean; down: boolean; left: boolean; right: boolean }
const keys = new Set<string>();
const touch = { x: 0, y: 0, a: false, b: false, c: false, t: false, start: false };
export let usingTouch = false;
/** which kind of control was used last: drives the on-screen button names */
export let lastSrc: 'kb' | 'pad' | 'touch' = 'kb';
/** Edge on Xbox (or ?xbox to try it on a PC) */
export const isXbox = /Xbox/i.test(navigator.userAgent) || /[?&]xbox/.test(location.search);
let virtualBack = false;
export let padsLost = 0;
addEventListener('gamepaddisconnected', () => { padsLost++; });
// On Xbox the B button can also make Edge go back a page. Keep a spare history entry
// so that 'back' stays inside the game and acts as the game's own Back button.
if (isXbox && history.pushState) {
  try { history.pushState({ cc: 1 }, '', location.href); } catch { }
  addEventListener('popstate', () => { try { history.pushState({ cc: 1 }, '', location.href); } catch { } virtualBack = true; });
}
let twoP = false;
export function setTwoPlayer(on: boolean) { twoP = on; }
let prev: Pad[] = [blank(), blank()];
let cur: Pad[] = [blank(), blank()];
function blank(): Pad { return { x: 0, y: 0, a: false, b: false, c: false, t: false, start: false, back: false, pause: false, up: false, down: false, left: false, right: false }; }

const GAME_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'Escape', 'Backspace', 'Slash', 'Quote'];
addEventListener('keydown', e => { keys.add(e.code); if (!e.code.startsWith('Gamepad')) lastSrc = 'kb'; if (GAME_KEYS.includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

type Src = { x: number; y: number; a: boolean; b: boolean; c: boolean; t: boolean; start: boolean; back: boolean; pause?: boolean };
const k = (...c: string[]) => c.some(x => keys.has(x));
// keyboard layouts: all = one player; left/right = two players sharing a keyboard
function kb(which: 'all' | 'left' | 'right'): Src {
  if (which === 'left') return {
    x: (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0), y: (k('KeyS') ? 1 : 0) - (k('KeyW') ? 1 : 0),
    a: k('KeyF'), b: k('KeyG'), c: k('KeyH'), t: k('ShiftLeft', 'KeyQ'), start: k('Enter', 'KeyP'), back: k('Escape', 'Backspace'),
  };
  if (which === 'right') return {
    x: (k('ArrowRight') ? 1 : 0) - (k('ArrowLeft') ? 1 : 0), y: (k('ArrowDown') ? 1 : 0) - (k('ArrowUp') ? 1 : 0),
    a: k('Comma', 'Numpad1'), b: k('Period', 'Numpad2'), c: k('Slash', 'Numpad3'), t: k('ShiftRight', 'ControlRight', 'Numpad0', 'Quote'), start: false, back: false,
  };
  return {
    x: (k('ArrowRight', 'KeyD') ? 1 : 0) - (k('ArrowLeft', 'KeyA') ? 1 : 0), y: (k('ArrowDown', 'KeyS') ? 1 : 0) - (k('ArrowUp', 'KeyW') ? 1 : 0),
    a: k('KeyJ', 'KeyZ', 'KeyF'), b: k('KeyK', 'KeyX', 'KeyG'), c: k('KeyL', 'KeyC', 'KeyH'), t: k('Space', 'ShiftLeft', 'ShiftRight', 'KeyI'),
    start: k('Enter', 'KeyP'), back: k('Escape', 'Backspace'),
  };
}
function gpad(gp: Gamepad): Src {
  const bt = (i: number) => !!gp.buttons[i]?.pressed;
  let x = 0, y = 0;
  const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
  if (Math.hypot(ax, ay) > 0.3) { x = ax; y = ay; }
  if (bt(12)) y = -1; if (bt(13)) y = 1; if (bt(14)) x = -1; if (bt(15)) x = 1;
  return { x, y, b: bt(2), a: bt(0), c: bt(1) || bt(3), t: bt(4) || bt(5) || bt(6) || bt(7), start: false, back: bt(1) || bt(8), pause: bt(8) || bt(9) };
}
function merge(srcs: Src[]): Pad {
  const p = blank();
  let x = 0, y = 0;
  for (const s of srcs) {
    if (Math.hypot(s.x, s.y) > 0.2) { x = s.x; y = s.y; }
    p.a ||= s.a; p.b ||= s.b; p.c ||= s.c; p.t ||= s.t; p.start ||= s.start; p.back ||= s.back; p.pause ||= s.pause ?? s.back;
  }
  const m = Math.hypot(x, y);
  if (m > 1) { x /= m; y /= m; }
  p.x = x; p.y = y;
  p.up = y < -0.5; p.down = y > 0.5; p.left = x < -0.5; p.right = x > 0.5;
  return p;
}
export function poll(): Pad[] {
  prev = cur;
  const gps = (navigator.getGamepads ? [...((globalThis as typeof globalThis & { TrocaderoPad?: { read(): ReturnType<Navigator['getGamepads']> } }).TrocaderoPad?.read() ?? navigator.getGamepads())] : []).filter(Boolean) as Gamepad[];
  const tch: Src[] = usingTouch ? [{ ...touch, t: touch.t || stickTurboOn(), back: false }] : [];
  let a: Src[], b: Src[];
  if (!twoP) { a = [kb('all'), ...gps.map(gpad), ...tch]; b = []; }
  else if (gps.length >= 2) { a = [gpad(gps[0]), kb('left'), ...tch]; b = [gpad(gps[1]), kb('right')]; }
  else if (gps.length === 1) { a = [kb('all'), ...tch]; b = [gpad(gps[0])]; }
  else { a = [kb('left'), ...tch]; b = [kb('right')]; }
  cur = [merge(a), merge(b)];
  if (virtualBack) { cur[0].back = cur[0].pause = true; virtualBack = false; }
  if (gps.some(gp => gp.buttons.some(bt => bt.pressed) || gp.axes.some(v => Math.abs(v) > 0.5))) lastSrc = 'pad';
  return cur;
}
/** pressed on any pad (menus) */
export function pressed(b: keyof Pad): boolean { return pressedP(0, b) || pressedP(1, b); }
export function pressedP(i: number, b: keyof Pad): boolean { return !!cur[i][b] && !prev[i][b]; }
export function controlsHint(): string[] {
  const n = (navigator.getGamepads ? [...((globalThis as typeof globalThis & { TrocaderoPad?: { read(): ReturnType<Navigator['getGamepads']> } }).TrocaderoPad?.read() ?? navigator.getGamepads())] : []).filter(Boolean).length;
  if (n >= 2) return ['P1: CONTROLLER 1', 'P2: CONTROLLER 2'];
  if (n === 1) return ['P1: KEYBOARD (ARROWS, J K L, SPACE)', 'P2: CONTROLLER'];
  return ['P1: WASD MOVE  F PASS  G SHOOT  H SUPER  Q TURBO', 'P2: ARROWS  , PASS  . SHOOT  / SUPER  RSHIFT TURBO'];
}

// ---- touch controls (DOM overlay)
// Left side: a floating stick that appears under your thumb. Full speed from a light push,
// turbo when you push to the edge. Right side: the nearest button to your finger wins;
// open space on the right is a gesture pad (tap = pass, flick up = shoot).
type BtnKey = 'a' | 'b' | 'c' | 't';
const BTN_KEYS: BtnKey[] = ['b', 'a', 'c', 't'];
// default spots, px from the bottom-right corner (centre of each button) and base sizes
const DEF_POS: Record<BtnKey, [number, number]> = { b: [62, 96], a: [156, 52], c: [158, 144], t: [62, 192] };
const BASE: Record<BtnKey, number> = { b: 92, a: 76, c: 66, t: 70 };
const TL = 'chalkcourt.touch';
// dpad: the left thumb gets a fixed see-through D-pad instead of the floating stick (Options › TOUCH CONTROLS)
export const touchLayout = { pos: { ...DEF_POS } as Record<BtnKey, [number, number]>, size: 1, dpad: false };
try { const sv = JSON.parse(localStorage.getItem(TL) || '{}'); if (sv.pos) Object.assign(touchLayout.pos, sv.pos); if (sv.size) touchLayout.size = sv.size; touchLayout.dpad = !!sv.dpad; } catch { }
export function saveTouchLayout() { try { localStorage.setItem(TL, JSON.stringify(touchLayout)); } catch { } }
export function resetTouchLayout() { touchLayout.pos = { ...DEF_POS }; touchLayout.size = 1; saveTouchLayout(); applyLayout(); }
export function setDpad(on: boolean) { touchLayout.dpad = on; saveTouchLayout(); applyLayout(); }
/** a quick tap in the open area: where it landed (client px) so the game can pass to whoever is there */
export let touchTap: { x: number; y: number } | null = null;
export function takeTouchTap() { const t = touchTap; touchTap = null; return t; }
let editing = false;
let uiRoot: HTMLElement | null = null;
const pulse: Partial<Record<BtnKey, number>> = {};   // short presses from gestures (frames left)

function applyLayout() {
  if (!uiRoot) return;
  const k = touchLayout.size;
  for (const key of BTN_KEYS) {
    const el = uiRoot.querySelector(`[data-btn="${key}"]`) as HTMLElement;
    const d = BASE[key] * k;
    // keep every button fully on screen, whatever size it is
    const rx = Math.max(d / 2 + 4, Math.min(innerWidth - d / 2 - 4, touchLayout.pos[key][0])), by = Math.max(d / 2 + 4, Math.min(innerHeight - d / 2 - 4, touchLayout.pos[key][1]));
    el.style.width = el.style.height = `${d}px`;
    el.style.right = `calc(${rx - d / 2}px + env(safe-area-inset-right))`;
    el.style.bottom = `calc(${by - d / 2}px + env(safe-area-inset-bottom))`;
  }
  uiRoot.style.setProperty('--stick', `${120 * k}px`);
  uiRoot.classList.toggle('dp', touchLayout.dpad);
}
export function setTouchEdit(on: boolean) {
  editing = on;
  if (!uiRoot) return;
  uiRoot.classList.toggle('edit', on);
  if (on) {
    usingTouch = true; uiRoot.hidden = false; uiRoot.classList.add('inplay');
    const names: Record<BtnKey, string> = { a: 'PASS', b: 'SHOOT', c: 'SUPER', t: 'TURBO' };
    for (const k of BTN_KEYS) (uiRoot.querySelector(`[data-btn="${k}"] span`) as HTMLElement).textContent = names[k];
    applyLayout();
  } else uiRoot.classList.remove('inplay');
}
function buzz(ms = 8) { try { (navigator as any).vibrate?.(ms); } catch { } }

export function setupTouch(root: HTMLElement, onAny: () => void) {
  const ui = root.querySelector('#touch') as HTMLElement;
  uiRoot = ui;
  const stick = ui.querySelector('.stick') as HTMLElement;
  const knob = ui.querySelector('.knob') as HTMLElement;
  const zone = ui.querySelector('.zone') as HTMLElement;
  const btnEl = (k: BtnKey) => ui.querySelector(`[data-btn="${k}"]`) as HTMLElement;
  applyLayout();
  const show = () => { lastSrc = 'touch'; if (!usingTouch) { usingTouch = true; ui.hidden = false; } onAny(); };
  addEventListener('touchstart', show, { passive: true });

  // ---------- floating stick
  let stickId: number | null = null, sx = 0, sy = 0;
  const R = () => 54 * touchLayout.size;
  const placeStick = () => { stick.style.left = `${sx}px`; stick.style.top = `${sy}px`; };
  // D-pad: the thumb's angle from the cross's centre gives 8 digital directions, at full speed
  const dpad = ui.querySelector('.dpad') as HTMLElement, arms = Array.from(dpad.querySelectorAll('i')) as HTMLElement[];
  const showArms = (x: number, y: number) => { for (const a of arms) a.classList.toggle('on', (a.className.startsWith('u') && y < 0) || (a.className.startsWith('d') && y > 0) || (a.className.startsWith('l') && x < 0) || (a.className.startsWith('r') && x > 0)); };
  const moveDpad = (cx: number, cy: number) => {
    const r = dpad.getBoundingClientRect(), dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    let x = 0, y = 0;
    if (Math.hypot(dx, dy) > r.width * 0.12) { const s = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)); x = Math.round(Math.cos(s * Math.PI / 4)); y = Math.round(Math.sin(s * Math.PI / 4)); }
    const n = Math.hypot(x, y) || 1; touch.x = x / n; touch.y = y / n; showArms(x, y);
  };
  const moveStick = (cx: number, cy: number) => {
    if (touchLayout.dpad) return moveDpad(cx, cy);
    const r = R();
    let dx = (cx - sx) / r, dy = (cy - sy) / r;
    let m = Math.hypot(dx, dy);
    // thumb slid far past the ring: drag the ring along so it stays under the thumb
    if (m > 1.35) { const f = (m - 1.35) / m; sx += (cx - sx) * f; sy += (cy - sy) * f; placeStick(); dx = (cx - sx) / r; dy = (cy - sy) / r; m = Math.hypot(dx, dy); }
    const raw = Math.min(1, m);
    // snappy response: tiny dead zone, full speed from about 40% of the ring
    const out = raw < 0.12 ? 0 : Math.min(1, (raw - 0.12) / 0.28);
    touch.x = m ? dx / m * out : 0; touch.y = m ? dy / m * out : 0;
    const turbo = m >= 0.92;
    if (turbo !== stickTurbo) { stickTurbo = turbo; if (turbo) buzz(6); }
    knob.style.transform = `translate(${dx / Math.max(1, m) * r * 0.75}px, ${dy / Math.max(1, m) * r * 0.75}px)`;
    stick.classList.toggle('turbo', turbo);
  };
  let stickTurbo = false;
  const endStick = () => { stickId = null; touch.x = touch.y = 0; stickTurbo = false; showArms(0, 0); knob.style.transform = ''; stick.classList.remove('on', 'turbo'); };

  // ---------- right side: nearest button, or gestures in open space
  type Track = { key: BtnKey | null; x0: number; y0: number; t0: number; done: boolean };
  const tracks = new Map<number, Track>();
  const held = new Map<BtnKey, number>();   // how many fingers hold each button
  const hold = (k: BtnKey, on: boolean) => {
    held.set(k, Math.max(0, (held.get(k) || 0) + (on ? 1 : -1)));
    const n = held.get(k)!;
    touch[k] = n > 0; btnEl(k).classList.toggle('on', n > 0);
    if (on) { buzz(); const el = btnEl(k); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  };
  const nearest = (cx: number, cy: number): BtnKey | null => {
    let best: BtnKey | null = null, bd = Infinity;
    for (const k of BTN_KEYS) {
      const r = btnEl(k).getBoundingClientRect();
      const d = Math.hypot(cx - (r.left + r.width / 2), cy - (r.top + r.height / 2)) / (r.width / 2);
      if (d < bd) { bd = d; best = k; }
    }
    return bd < 1.7 ? best : null;     // up to 1.7x a button's size still counts as that button
  };

  // ---------- layout editing: drag buttons around
  let drag: { k: BtnKey; id: number; ox: number; oy: number } | null = null;

  zone.addEventListener('pointerdown', e => {
    show(); e.preventDefault();
    const W = innerWidth, H = innerHeight;
    if (editing) {
      const k = nearest(e.clientX, e.clientY);
      if (k) { const [rx, by] = touchLayout.pos[k]; drag = { k, id: e.pointerId, ox: W - e.clientX - rx, oy: H - e.clientY - by }; zone.setPointerCapture(e.pointerId); }
      else touchTap = { x: e.clientX, y: e.clientY };   // the edit screen's own buttons
      return;
    }
    const k = e.clientX > W * 0.45 ? nearest(e.clientX, e.clientY) : null;
    if (k) { tracks.set(e.pointerId, { key: k, x0: e.clientX, y0: e.clientY, t0: performance.now(), done: false }); hold(k, true); }
    else if (e.clientX < W * 0.45 && e.clientY > H * 0.3 && stickId === null) {
      stickId = e.pointerId; sx = e.clientX; sy = e.clientY; if (!touchLayout.dpad) { placeStick(); stick.classList.add('on'); } moveStick(sx, sy);
    } else tracks.set(e.pointerId, { key: null, x0: e.clientX, y0: e.clientY, t0: performance.now(), done: false });
    zone.setPointerCapture(e.pointerId);
  });
  zone.addEventListener('pointermove', e => {
    if (drag && e.pointerId === drag.id) {
      const W = innerWidth, H = innerHeight, d = BASE[drag.k] * touchLayout.size / 2;
      touchLayout.pos[drag.k] = [Math.max(d, Math.min(W - d, W - e.clientX - drag.ox)), Math.max(d, Math.min(H - d, H - e.clientY - drag.oy))];
      applyLayout(); return;
    }
    if (e.pointerId === stickId) return moveStick(e.clientX, e.clientY);
    const tr = tracks.get(e.pointerId);
    // flick up in the open area = shoot
    if (tr && !tr.key && !tr.done && tr.y0 - e.clientY > 36 && Math.abs(e.clientX - tr.x0) < tr.y0 - e.clientY && performance.now() - tr.t0 < 400) {
      tr.done = true; pulse.b = 6; touch.b = true; buzz(); const el = btnEl('b'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    }
  });
  const up = (e: PointerEvent) => {
    if (drag && e.pointerId === drag.id) { drag = null; saveTouchLayout(); return; }
    if (e.pointerId === stickId) return endStick();
    const tr = tracks.get(e.pointerId);
    if (!tr) return;
    tracks.delete(e.pointerId);
    if (tr.key) return hold(tr.key, false);
    // quick tap in the open area = pass (to whoever is under your finger, if anyone)
    if (!tr.done && Math.hypot(e.clientX - tr.x0, e.clientY - tr.y0) < 18 && performance.now() - tr.t0 < 350) {
      touchTap = { x: e.clientX, y: e.clientY }; pulse.a = 6; touch.a = true;
    }
  };
  zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);

  const pauseBtn = ui.querySelector('[data-btn="start"]') as HTMLElement;
  pauseBtn.addEventListener('pointerdown', e => { show(); touch.start = true; e.preventDefault(); e.stopPropagation(); });
  const pauseUp = () => { touch.start = false; };
  pauseBtn.addEventListener('pointerup', pauseUp); pauseBtn.addEventListener('pointercancel', pauseUp);
  addEventListener('resize', applyLayout);
}
/** called once per game tick: ends gesture presses after a few frames; stick turbo */
export function touchTick() {
  for (const k of ['a', 'b'] as const) if (pulse[k]) { if (--pulse[k]! <= 0) { pulse[k] = 0; if (!uiRoot?.querySelector(`[data-btn="${k}"].on`)) touch[k] = false; } }
}
export function stickTurboOn() { return !!uiRoot?.querySelector('.stick.turbo'); }
export function setTouchLabels(a: string, b: string, c: string, cReady: boolean, visible: boolean) {
  const ui = document.querySelector('#touch') as HTMLElement;
  if (!usingTouch) return;
  ui.classList.toggle('inplay', visible || editing);
  const set = (k: string, t: string) => { const el = ui.querySelector(`[data-btn="${k}"] span`) as HTMLElement; if (el.textContent !== t) el.textContent = t; };
  set('a', a); set('b', b); set('c', c);
  (ui.querySelector('[data-btn="c"]') as HTMLElement).classList.toggle('ready', cReady);
}
