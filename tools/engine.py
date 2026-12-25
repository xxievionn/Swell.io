#!/usr/bin/env python3
"""Cuts the engine loops of src/assets/engine out of open recordings (docs/sound.md says whose).  python3 tools/engine.py <folder with the recordings>
Like tools/ambient.py: the end of a loop is blended into its beginning, and a quarter of a second of it is repeated on both sides, so the
game loops from .25 to .25 + its length. An engine has a beat, so the length is moved by up to 0.12 s to where the end fits the beginning
best (blending two beats that don't match sounds like a gap), and slow swells are evened out: a loop must not pump.
Prints the lengths for src/audio/engine.ts."""
import subprocess, sys
from pathlib import Path
import numpy as np

SRC, OUT = Path(sys.argv[1]), Path(__file__).parent.parent / 'src/assets/engine'
SR, WRAP, MIX = 32000, 0.25, 0.5
# name: (recording, from, length, high pass, low pass, kbit/s). Length 0: no loop
CUTS = {
    'idle': ('diesel.wav', 0, 6.98, 25, 5000, 56),
    'work': ('tank_engine_572294_0.ogg', 0.3, 6.6, 30, 7000, 64),
    'drive': ('tank_engine_329800_0.ogg', 0.1, 4.4, 30, 9000, 64),
    'soft': ('running-gear.wav', 0, 5.2, 90, 8000, 56),
    'hard': ('tank_engine_121531_0.ogg', 0.2, 6.6, 260, 11000, 72),
    'turret': ('turret_2.mp3', 0.25, 1.4, 120, 9000, 48),
    'start': ('tank_start_1.mp3', 0.9, 0, 30, 9000, 56),
}
WHOLE = ('idle', 'soft')  # already a loop from end to end
OUT.mkdir(parents=True, exist_ok=True)
total = 0
for name, (src, at, length, low, high, kbit) in CUTS.items():
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(SRC / src), '-af', f'highpass=f={low},lowpass=f={high}', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32)[int(at * SR):].copy()
    if not length:
        n = int(SR * 0.03)
        a[:n] *= np.linspace(0, 1, n)
        n = int(SR * 0.9)
        a[-n:] *= np.linspace(1, 0, n) ** 1.5
    else:
        if name in WHOLE:
            a = a[: int(length * SR)]
            a = np.concatenate([a, a])
        if name != 'turret':
            # even out what swells over half a second or more
            w = int(0.5 * SR)
            e = np.sqrt(np.convolve(np.pad(a * a, (w // 2, w - w // 2 - 1), 'reflect'), np.ones(w) / w, 'valid'))
            a = a * (np.median(e) / e) ** 0.8
        if name in WHOLE:
            b = a[: int(length * SR)]
            fit = 1
        else:
            m, n0 = int(MIX * SR), int(length * SR)
            d = min(int(0.12 * SR), len(a) - n0 - m)
            r = [float(np.dot(a[:m], a[n:n + m]) / (np.linalg.norm(a[:m]) * np.linalg.norm(a[n:n + m]))) for n in range(n0 - int(0.12 * SR), n0 + d)]
            n = n0 - int(0.12 * SR) + int(np.argmax(r))
            fit = max(r)
            # the better the two fit, the more a plain blend keeps the level: between sine and straight line
            k = np.linspace(0, 1, m)
            up, down = np.sin(k * np.pi / 2), np.cos(k * np.pi / 2)
            g = 1 / np.sqrt(up**2 + down**2 + 2 * max(0, fit) * up * down)
            b = a[:n].copy()
            b[:m] = (a[:m] * up + a[n:n + m] * down) * g
        w = int(WRAP * SR)
        length = len(b) / SR
        a = np.concatenate([b[-w:], b, b[:w]])
    a = a * min(0.1 / np.sqrt(np.mean(a * a)), 0.89 / np.abs(a).max())
    f = OUT / (name + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbit}k', '-map_metadata', '-1', str(f)],
                   input=a.astype(np.float32).tobytes(), check=True)
    total += f.stat().st_size
    print(f'{name:7} length {length:.4f}  fit {fit if length else 0:.2f}  level {20 * np.log10(np.sqrt(np.mean(a * a))):.1f} dB  {f.stat().st_size // 1024} KB')
print(total // 1024, 'KB')
