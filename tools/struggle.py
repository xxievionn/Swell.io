#!/usr/bin/env python3
"""Cuts the sounds of a tank that is nearly gone, src/assets/struggle, out of open recordings (docs/sound.md says whose).
python3 tools/struggle.py <folder with the recordings>
sick: a sputtering engine, cut apart at every turn of the crank and put together again so that it misses: a cylinder that stays silent, a hard
one after it, and a speed that hunts up and down. Under it the rumble of an M4 tank. Nothing in it is calculated, it is only cut.
The rest are single blows, rattles and groans of iron, an engine that dies and catches again, and gas that leaks.
Prints the lengths of the loops for src/audio/struggle.ts."""
import subprocess, sys
from pathlib import Path
import numpy as np

SRC, OUT = Path(sys.argv[1]), Path(__file__).parent.parent / 'src/assets/struggle'
SR, WRAP = 32000, 0.25
rng = np.random.default_rng(5)
OUT.mkdir(parents=True, exist_ok=True)


def load(f, af='anull', rate=1.0):
    """rate: slower and deeper below 1"""
    if rate != 1:
        af = f'aresample=48000,asetrate={int(48000 * rate)},' + af
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(SRC / f), '-ac', '1', '-af', af, '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).copy()


def fade(a, up=0.002, down=0.12):
    n = min(len(a), max(1, int(up * SR)))
    a[:n] *= np.linspace(0, 1, n)
    n = min(len(a), int(down * SR))
    a[-n:] *= np.linspace(1, 0, n) ** 1.5
    return a


def rms(a):
    return np.sqrt(np.mean(a * a))


def loop(a, mix=0.4):
    """the end blended into the beginning, then a quarter of a second more on both sides"""
    m = int(mix * SR)
    k = np.linspace(0, np.pi / 2, m)
    b = a[:-m].copy()
    b[:m] = a[:m] * np.sin(k) + a[-m:] * np.cos(k)
    w = int(WRAP * SR)
    return np.concatenate([b[-w:], b, b[:w]]), len(b) / SR


def save(name, a, level, kbit=64, length=None):
    a = a * min(level / rms(a), 0.89 / np.abs(a).max())
    f = OUT / (name + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbit}k', '-map_metadata', '-1', str(f)],
                   input=a.astype(np.float32).tobytes(), check=True)
    print(f'{name:8} {len(a) / SR:.2f} s  {f"loop {length:.4f}" if length else "":14} peak {20 * np.log10(np.abs(a).max()):5.1f}  rms {20 * np.log10(rms(a)):5.1f}  {f.stat().st_size // 1024} KB')
    return f.stat().st_size


def turns():
    """the sputtering engine, one piece for every turn: cut where it is quietest, once per beat"""
    a = load('sputter.mp3', 'highpass=f=35')
    a = a[int(0.03 * SR): int(1.44 * SR)]
    h = SR // 1000
    e = np.sqrt((a[: len(a) // h * h].reshape(-1, h) ** 2).mean(1))
    e = np.convolve(e, np.hanning(13) / 6, 'same')
    z = e - e.mean()
    r = [np.dot(z[:-k], z[k:]) / np.sqrt(np.dot(z[:-k], z[:-k]) * np.dot(z[k:], z[k:])) for k in range(55, 110)]
    p = 55 + int(np.argmax(r))
    cuts = [int(np.argmin(e[:p]))]
    while cuts[-1] + p + 12 < len(e):
        c = cuts[-1] + p
        cuts.append(c - 8 + int(np.argmin(e[c - 8: c + 9])))
    print(f'sputter: a turn every {p} ms (likeness {max(r):.2f}), {len(cuts) - 1} turns')
    return a, [c * h for c in cuts]


def sick(secs=9.0):
    a, cuts = turns()
    x = int(0.006 * SR)
    out, gates = np.zeros(int((secs + 1) * SR), np.float32), []
    at, last, miss, hard = 0, [], 0, False
    n = 0
    while at < (secs + 0.4) * SR:
        k = int(rng.choice([i for i in range(len(cuts) - 1) if i not in last]))
        last = (last + [k])[-6:]
        s = a[max(0, cuts[k] - x): cuts[k + 1]].copy()
        # the speed hunts: up and down over two or three seconds, and it sinks when it misses
        t = at / SR
        speed = 0.93 + 0.1 * np.sin(2 * np.pi * t / 2.35) + 0.05 * np.sin(2 * np.pi * t / 0.93) - (0.1 if miss else 0) + rng.normal(0, 0.015)
        s = np.interp(np.arange(0, len(s) - 1, speed), np.arange(len(s)), s)
        s[:x] *= np.sin(np.linspace(0, np.pi / 2, x))
        s[-x:] *= np.cos(np.linspace(0, np.pi / 2, x))
        # one weak cylinder comes round every fourth turn; now and then two or three stay silent, and then one goes off too hard
        g = 1.45 if hard else 0.5 if n % 4 == 3 else rng.uniform(0.85, 1.1)
        hard = False
        if miss:
            miss -= 1
            g = 0.18
            hard = not miss
        elif rng.random() < 0.11:
            miss = int(rng.integers(1, 4))
        s = s[: len(out) - at]
        out[at: at + len(s)] += s * g
        gates.append((at, g))
        at += len(s) - x
        n += 1
    # the rumble of the tank, which gives way a little where the engine misses
    m = load('m4.mp3', 'highpass=f=30,lowpass=f=900')[int(10 * SR): int(20.5 * SR)][: len(out)]
    w = int(0.5 * SR)
    env = np.sqrt(np.convolve(np.pad(m * m, (w // 2, w - w // 2 - 1), 'reflect'), np.ones(w) / w, 'valid'))
    m = m / env
    g = np.interp(np.arange(len(m)), [q[0] for q in gates], [q[1] for q in gates])
    out = out[: int((secs + 0.4) * SR)]
    out = out / rms(out) + 0.5 * m[: len(out)] * (0.35 + 0.65 * np.clip(g, 0, 1))[: len(out)]
    return loop(out)


total = 0
a, n = sick()
total += save('sick', a, 0.13, 72, n)
# a blow inside the engine: a truck's iron ramp for the clack, a hollow pipe for the body
ramp = [load('ramp_a.wav', rate=0.8), load('ramp_b.wav', rate=0.86)]
pipe = [load('pipe_a.wav', rate=0.9)[int(0.5 / 0.9 * SR):], load('pipe_b.wav', rate=0.84), load('pipe_c.wav', rate=0.95)]


def hit(a):
    """from just before the blow"""
    i = int(np.argmax(np.abs(a) > 0.35 * np.abs(a).max()))
    return a[max(0, i - int(0.004 * SR)):]


for i, (r, p, k) in enumerate([(0, 1, 0.9), (1, 0, 0.9), (0, 2, 1.1), (1, 1, 0.7)]):
    r, p = hit(ramp[r]), hit(pipe[p])
    n = int(0.42 * SR)
    r, p = r[:n] / np.abs(r).max(), p[:n] / np.abs(p).max()
    b = np.zeros(n)
    b[: len(r)] += r
    b[: len(p)] += k * p
    total += save(f'knock{i + 1}', fade(b, 0.001, 0.28), 0.2)
for i, c in enumerate('abcd'):
    total += save(f'rattle{i + 1}', fade(load(f'rattle_{c}.wav', 'highpass=f=160,lowpass=f=5200', 0.92), 0.004), 0.1)
# a sign that creaks, played at half its speed: a hull that is being bent
for i, c in enumerate('bc'):
    total += save(f'bend{i + 1}', fade(load(f'creak_{c}.wav', 'highpass=f=250,lowpass=f=3400', 0.42)[: int(1.5 * SR)], 0.01, 0.3), 0.1, 56)
# it dies, and catches again
off, on = load('diesel_stop.wav', rate=0.93)[: int(0.5 * SR)], load('diesel_start.wav')[int(0.5 * SR):]
off, on = fade(off, 0.004, 0.25), fade(on, 0.05, 0.3)
b = np.zeros(int(0.42 * SR) + len(on))
b[: len(off)] += off / rms(off)
b[-len(on):] += 0.9 * on / rms(on)
total += save('choke', b, 0.15)
a, n = loop(load('steam.wav', 'highpass=f=500,lowpass=f=6000')[int(0.2 * SR): int(4.6 * SR)])
total += save('leak', a, 0.1, 56, n)
print(total // 1024, 'KB')
