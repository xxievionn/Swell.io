#!/usr/bin/env python3
"""The two sounds of a victory, from Spencer's own files.  python3 tools/win.py "<Fortnite Victory Royale Sound Effect.mp3>" "<GTA IV Soviet Connection.mp3>"
win.mp3: the sound itself, a little punchier and deeper, as Spencer asked (2026-12-25).
drop.mp3: from 0:15, five and a half seconds before the drop (0:20.59) to the end of that part. audio/moments.ts lets the beat land as the sound ends."""
import subprocess, sys
from pathlib import Path

import numpy as np

OUT = Path(__file__).parent.parent / 'src/assets/win'
OUT.mkdir(exist_ok=True)
R = 48000

def rd(f, *a):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, *a, '-ac', '2', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()

def wr(x, name, rate):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, '-map_metadata', '-1', str(OUT / name)],
                   input=x.astype(np.float32).tobytes(), check=True)
    print(name, round(len(x) / R, 2), 's', (OUT / name).stat().st_size)

def follow(e, up, down):
    """an envelope that rises and falls in its own time (seconds)"""
    a, b, y, o = np.exp(-1 / (up * R)), np.exp(-1 / (down * R)), 0.0, np.empty(len(e))
    for i, v in enumerate(e.tolist()):
        k = a if v > y else b
        y = v + (y - v) * k
        o[i] = y
    return o

# deeper: three quarters of a semitone lower, and more of what lies below 110 Hz. Cleaner in between, a little edge on top
x = rd(sys.argv[1], '-af', f'aresample={R},atrim=start=0.085,asetpts=PTS-STARTPTS,asetrate={int(R * 0.957)},aresample={R},highpass=f=26,'
       'bass=g=2.8:f=95:w=0.7,equalizer=f=330:t=q:w=1:g=-0.7,equalizer=f=2900:t=q:w=0.9:g=1.6')
# punchier: whatever begins gets up to 4 dB more for a moment, and what rings on makes room for the next hit
e = np.abs(x).max(1)
fast, slow = follow(e, 0.0008, 0.06), follow(e, 0.022, 0.12)
hit = np.clip((fast + 1e-4) / (slow + 1e-4), 1, 3)
x *= np.clip(hit ** 0.75, 1, 10 ** (4 / 20))[:, None]
k = follow(np.abs(x).max(1), 0.018, 0.14)
x *= (np.maximum(1, k / 0.35) ** -0.3)[:, None]
x /= np.abs(x).max() / 0.98
x = np.tanh(x * 1.35) / np.tanh(1.35) * 0.9
n = int(4.2 * R)
x = x[:n]
x[-R // 2:] *= np.linspace(1, 0, R // 2)[:, None] ** 2
wr(x, 'win.mp3', '160k')

y = rd(sys.argv[2])[int(15.0 * R):int(79.0 * R)]
f = int(3.5 * R)
y[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5
y[:R // 50] *= np.linspace(0, 1, R // 50)[:, None]
wr(y, 'drop.mp3', '96k')
