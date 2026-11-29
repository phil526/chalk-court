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
  return { x, y, b: bt(0), a: bt(2), c: bt(1) || bt(3), t: bt(4) || bt(5) || bt(6) || bt(7), start: bt(9), back: bt(1) || bt(8), pause: bt(8) };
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
  const gps = (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(Boolean) as Gamepad[];
  const tch: Src[] = usingTouch ? [{ ...touch, back: false }] : [];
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
  const n = (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(Boolean).length;
  if (n >= 2) return ['P1: CONTROLLER 1', 'P2: CONTROLLER 2'];
  if (n === 1) return ['P1: KEYBOARD (ARROWS, J K L, SPACE)', 'P2: CONTROLLER'];
  return ['P1: WASD MOVE  F PASS  G SHOOT  H SUPER  Q TURBO', 'P2: ARROWS  , PASS  . SHOOT  / SUPER  RSHIFT TURBO'];
}

// ---- touch controls (DOM overlay)
export function setupTouch(root: HTMLElement, onAny: () => void) {
  const ui = root.querySelector('#touch') as HTMLElement;
  const stick = ui.querySelector('.stick') as HTMLElement;
  const knob = ui.querySelector('.knob') as HTMLElement;
  let stickId: number | null = null, sx = 0, sy = 0;
  const show = () => { lastSrc = 'touch'; if (!usingTouch) { usingTouch = true; ui.hidden = false; } onAny(); };
  addEventListener('touchstart', show, { passive: true });
  stick.addEventListener('pointerdown', e => {
    show(); stickId = e.pointerId; stick.setPointerCapture(e.pointerId);
    const r = stick.getBoundingClientRect(); sx = r.left + r.width / 2; sy = r.top + r.height / 2; move(e);
  });
  const move = (e: PointerEvent) => {
    if (e.pointerId !== stickId) return;
    const r = stick.getBoundingClientRect().width / 2;
    let dx = (e.clientX - sx) / r, dy = (e.clientY - sy) / r;
    const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
    touch.x = dx; touch.y = dy;
    knob.style.transform = `translate(${dx * r * 0.6}px, ${dy * r * 0.6}px)`;
  };
  stick.addEventListener('pointermove', move);
  const end = (e: PointerEvent) => { if (e.pointerId !== stickId) return; stickId = null; touch.x = touch.y = 0; knob.style.transform = ''; };
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  for (const b of ui.querySelectorAll<HTMLElement>('[data-btn]')) {
    const k = b.dataset.btn as 'a' | 'b' | 'c' | 't' | 'start';
    b.addEventListener('pointerdown', e => { show(); touch[k] = true; b.classList.add('on'); b.setPointerCapture(e.pointerId); e.preventDefault(); });
    const up = () => { touch[k] = false; b.classList.remove('on'); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
  }
}
export function setTouchLabels(a: string, b: string, c: string, cReady: boolean, visible: boolean) {
  const ui = document.querySelector('#touch') as HTMLElement;
  if (!usingTouch) return;
  ui.classList.toggle('inplay', visible);
  const set = (k: string, t: string) => { const el = ui.querySelector(`[data-btn="${k}"] span`) as HTMLElement; if (el.textContent !== t) el.textContent = t; };
  set('a', a); set('b', b); set('c', c);
  (ui.querySelector('[data-btn="c"]') as HTMLElement).classList.toggle('ready', cReady);
}
