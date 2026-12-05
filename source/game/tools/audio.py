# Cut, level and loop the recorded sounds, then write src/recs.ts (base64 MP3s, decoded in the game).
# Claude cannot listen: every cut here is chosen from measurements. Philip's ear is the real review.
import subprocess, base64, json, os, sys, io
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); RAW = os.path.join(HERE, '..', 'assets', 'audio', 'raw'); OUT = os.path.join(HERE, '..', 'assets', 'audio')
SR = 44100

def load(path, ch=1):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(b, dtype=np.float32).copy()
    return x.reshape(-1, ch) if ch > 1 else x

def env(x, win=0.01):
    n = int(SR * win); m = len(x) // n
    return np.sqrt((x[:m * n].reshape(m, n) ** 2).mean(axis=1) + 1e-12)

def db(v): return 20 * np.log10(max(v, 1e-9))

# name: (raw file, max length s, peak dBFS, start override s or None, onset threshold dB below peak)
FX = {
  'bounce':  ('fx_bounce', 0.22, -4, None, 24), 'swish': ('fx_swish', 0.9, -5, None, 30), 'rim': ('fx_rim2', 0.8, -5, None, 24),
  'dunk':    ('fx_dunk', 1.1, -2, None, 24), 'squeak': ('fx_squeak', 0.45, -9, None, 24), 'catch': ('fx_catch', 0.2, -6, None, 24),
  'pass':    ('fx_pass', 0.45, -8, None, 24), 'steal': ('fx_steal', 0.45, -5, None, 24), 'block': ('fx_block', 0.5, -3, None, 24),
  'fall':    ('fx_fall', 0.7, -5, None, 24), 'whistle': ('fx_whistle', 0.7, -7, None, 24), 'buzzer': ('fx_buzzer', 1.4, -5, None, 24),
  'cheer':   ('fx_cheer', 2.6, -6, None, 30), 'ooh': ('fx_ooh', 2.2, -7, None, 30), 'special': ('fx_special', 2.0, -4, None, 30),
  'horn':    ('fx_horn', 1.2, -6, None, 24), 'coin': ('fx_coin', 0.6, -7, None, 24), 'buy': ('fx_buy', 0.6, -5, None, 24),
  'sparkle': ('fx_sparkle2', 0.7, -8, None, 24), 'shove': ('fx_shove', 0.4, -5, None, 24), 'chalk': ('fx_chalk', 0.6, -10, None, 24),
  'splash':  ('fx_splash', 0.5, -6, None, 24), 'levelup': ('fx_levelup', 1.6, -6, None, 30),
}
CROWD_LOOP = ('fx_crowd', -14)
MUSIC = {'menu': ('mus_menu', 100), 'match': ('mus_match', 120), 'frenzy': ('mus_frenzy', 140), 'results': ('mus_results', 110)}

def cut_fx(name):
    f, maxlen, peak, start, thr = FX[name]
    x = load(os.path.join(RAW, f + '.mp3'))
    e = env(x); p = e.max(); edb = 20 * np.log10(e / p)
    if start is None:
        i0 = int(np.argmax(edb > -thr)); s = max(0, i0 * 441 - int(0.004 * SR))
    else: s = int(start * SR)
    y = x[s:s + int(maxlen * SR)]
    ye = env(y); last = np.nonzero(20 * np.log10(ye / ye.max()) > -40)[0]
    y = y[:min(len(y), (last[-1] + 1) * 441 + int(0.02 * SR))] if len(last) else y
    fo = min(len(y) // 3, int(0.06 * SR)); y[-fo:] *= np.linspace(1, 0, fo) ** 2
    y[:32] *= np.linspace(0, 1, 32)
    y = y / (np.abs(y).max() + 1e-9) * 10 ** (peak / 20)
    return y, s / SR

def beat_period(x, bpm):
    # check the tempo we asked for against the music's onset rhythm
    e = env(x, 0.005); d = np.maximum(0, np.diff(e)); d -= d.mean()
    ac = np.correlate(d, d, 'full')[len(d) - 1:]
    want = 60 / bpm / 0.005; lo, hi = int(want * 0.9), int(want * 1.1)
    # fine search: score each tempo near the one asked for over 32 beats of the autocorrelation
    best, bt = -1e18, 60 / bpm
    for t in np.arange(60 / bpm * 0.97, 60 / bpm * 1.03, 0.0002):
        sc = sum(np.interp(m * t / 0.005, np.arange(len(ac)), ac) for m in range(1, 33))
        if sc > best: best, bt = sc, t
    return bt

def cut_music(name):
    f, bpm = MUSIC[name]
    x = load(os.path.join(RAW, f + '.mp3'), 2)
    mono = x.mean(axis=1); beat = 60 / bpm; bar = beat * 4   # the model keeps the tempo asked for; onsets fit it better than the estimate (beat_period)
    e = env(mono, 0.005); thr = e.max() * 10 ** (-24 / 20)
    s = max(0, int(np.argmax(e > thr)) * 0.005 - 0.01)
    total = len(mono) / SR; cf = 0.05
    nbars = int((total - s - cf - 0.4) // bar) // 4 * 4
    if name == 'results':   # fanfare first, then loop back to the groove after it
        pass
    a, b = int(s * SR), int((s + nbars * bar) * SR); c = int(cf * SR)
    loop = x[a:b].copy(); tail = x[b:b + c]
    w = np.linspace(0, 1, c)[:, None]
    loop[:c] = loop[:c] * w + tail * (1 - w)
    loop = loop / (np.abs(loop).max() + 1e-9) * 10 ** (-1 / 20)
    return loop, dict(bpm=round(60 / beat, 2), bars=nbars, start=round(s, 3), len=round(len(loop) / SR, 3))

def crowd_loop():
    f, peak = CROWD_LOOP
    x = load(os.path.join(RAW, f + '.mp3')); x = x[int(0.3 * SR):int(5.6 * SR)].copy(); c = int(0.4 * SR)
    w = np.linspace(0, 1, c); head = x[:c].copy(); x = x[c:]; x[-c:] = x[-c:] * (1 - w) + head * w
    return x / (np.abs(x).max() + 1e-9) * 10 ** (peak / 20)

def enc(y, ch, kbps, rate):
    raw = y.astype(np.float32).tobytes()
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-i', '-', '-ar', str(rate), '-ac', str(ch), '-b:a', f'{kbps}k', '-f', 'mp3', '-'], input=raw, capture_output=True, check=True).stdout

recs, info = {}, {}
for n in FX:
    y, s = cut_fx(n); m = enc(y, 1, 64, 32000); recs[n] = m; info[n] = dict(start=round(s, 3), len=round(len(y) / SR, 3), kb=len(m) // 1024)
y = crowd_loop(); recs['crowd'] = enc(y, 1, 48, 22050); info['crowd'] = dict(len=round(len(y) / SR, 2))
loops = {}
for n in MUSIC:
    y, i = cut_music(n); m = enc(y, 2, 96, 44100); recs['mus_' + n] = m; info['mus_' + n] = {**i, 'kb': len(m) // 1024}; loops['mus_' + n] = i['len']
loops['crowd'] = info['crowd']['len']
for n, m in recs.items(): open(os.path.join(OUT, n + '.mp3'), 'wb').write(m)
with open(os.path.join(HERE, '..', 'src', 'recs.ts'), 'w') as fh:
    fh.write('// Recorded sounds (Higgsfield, 5 Dec 2026), cut and levelled by tools/audio.py. Do not edit by hand.\n')
    fh.write('export const LOOPS: Record<string, number> = ' + json.dumps(loops) + ';\n')
    fh.write('export const RECS: Record<string, string> = {\n')
    for n, m in recs.items(): fh.write(f"  {n}: '{base64.b64encode(m).decode()}',\n")
    fh.write('};\n')
print(json.dumps(info, indent=0)); print('total KB', sum(len(m) for m in recs.values()) // 1024)
