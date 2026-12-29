#!/usr/bin/env python3
"""Cuts the ambient loops of src/assets/ambient out of long recordings.  python3 tools/ambient.py <hour.mp3> <folder with the free sounds>
A loop is cut a little longer than it is, its end is blended into its beginning, and a quarter of a second of the loop is repeated on both
sides. So the game can loop from .25 to .25 + its length, whatever an mp3 decoder puts in front. The lengths are in src/audio/ambient.ts."""
import subprocess, sys
from pathlib import Path
import numpy as np

HOUR, FREE = sys.argv[1], Path(sys.argv[2])
OUT = Path(__file__).parent.parent / 'src/assets/ambient'
SR, WRAP, MIX = 32000, 0.25, 3
# name: (source, from, length, rate of the file, kbit/s, high pass). Length 0: no loop, a single call
CUTS = {
    'cave': (HOUR, 215, 32, 16000, 32, 40),
    'lake': (HOUR, 702, 42, 32000, 40, 60),
    'lakenight': (HOUR, 1126, 40, 32000, 40, 60),
    'bay': (HOUR, 1272, 44, 22050, 32, 40),
    'sea': (HOUR, 1900, 34, 32000, 40, 40),
    'pond': (HOUR, 2520, 24, 32000, 40, 60),
    'camp': (HOUR, 3285, 36, 32000, 40, 60),
    'birds': ('animals/birds.mp3', 44, 48, 32000, 48, 300),
    'trees': ('nature/wind-in-trees.mp3', 12, 24, 32000, 40, 60),
    'jungle': ('nature/jungle.mp3', 95, 40, 32000, 48, 150),
    'crickets': ('animals/crickets.mp3', 30, 24, 32000, 40, 300),
    'howl': ('nature/howling-wind.mp3', 6, 44, 16000, 32, 40),
    'wind': ('nature/wind.mp3', 20, 40, 16000, 32, 40),
    'rain': ('rain/heavy-rain.mp3', 1, 17, 32000, 48, 120),
    'crows': ('animals/crows.mp3', 23, 13, 32000, 40, 300),
    'owl': ('animals/owl.mp3', 9.6, 3.3, 16000, 32, 150),
    'woodpecker': ('animals/woodpecker.mp3', 5.6, 3.6, 22050, 32, 200),
}
CALLS = ('crows', 'owl', 'woodpecker')

total = 0
for name, (src, at, length, rate, kbit, low) in CUTS.items():
    path = src if src == HOUR else str(FREE / src)
    want = length + (0 if name in CALLS else MIX)
    raw = subprocess.run(
        ['ffmpeg', '-v', 'error', '-ss', str(at), '-t', str(want), '-i', path, '-af', f'highpass=f={low}', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
        capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32)
    assert len(a) >= want * SR * 0.99, (name, len(a) / SR)
    if name in CALLS:
        n = int(SR * 0.5)
        a = a.copy()
        a[:n] *= np.linspace(0, 1, n) ** 2
        a[-2 * n:] *= np.linspace(1, 0, 2 * n) ** 2
    else:
        n, m = int(length * SR), MIX * SR
        a = np.pad(a, (0, max(0, n + m - len(a))))
        k = np.linspace(0, 1, m) * np.pi / 2
        b = a[:n].copy()
        b[:m] = a[:m] * np.sin(k) + a[n:n + m] * np.cos(k)
        w = int(WRAP * SR)
        a = np.concatenate([b[-w:], b, b[:w]])
    # all about as loud as each other: how loud each of them is in the game is said there
    a = a * min(0.07 / np.sqrt(np.mean(a * a)), 0.89 / np.abs(a).max())
    print(f'{name:11} {len(a) / SR:6.2f} s  level {20 * np.log10(np.sqrt(np.mean(a * a))):6.1f} dB  peak {np.abs(a).max():.2f}', end='')
    f = OUT / (name + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', str(rate), '-c:a', 'libmp3lame', '-b:a', f'{kbit}k', '-map_metadata', '-1', str(f)],
                   input=a.astype(np.float32).tobytes(), check=True)
    total += f.stat().st_size
    print(f'  {f.stat().st_size // 1024} KB')
print(total // 1024, 'KB')
