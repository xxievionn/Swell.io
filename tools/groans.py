#!/usr/bin/env python3
"""Cuts the groans of the soldiers.  python3 tools/groans.py <folder with the recordings>
All public domain (CC0): micahlg "Hurt Sounds" (freesound 413181, 413183, 413184, 413185) and MrFossy "Voice_AdultMale_PainGrunts" (547200 to
547209). docs/sound.md has the links. The short grunts are played a little slower: a tired groan, not a cry."""
import array, subprocess, sys
from pathlib import Path

SRC = Path(sys.argv[1])
OUT = Path(__file__).parent.parent / 'src/assets/groan'
OUT.mkdir(exist_ok=True)
# file, from, seconds, how fast
TAKES = [('m1.ogg', 0, 0, 0.82), ('m2.ogg', 0, 0, 0.84), ('m3.ogg', 0, 0, 0.72), ('m4.ogg', 0, 0, 0.82),
         ('pv_hurt.ogg', 2.17, 0.36, 0.7), ('pv_hurt.ogg', 2.67, 0.42, 0.68), ('pv_hurt.ogg', 4.06, 0.4, 0.66), ('pv_hurt.ogg', 4.97, 0.38, 0.7)]
R = 24000
for i, (name, a, d, k) in enumerate(TAKES):
    cut = ['-ss', str(a)] + (['-t', str(d)] if d else [])
    # silence off the front, everything at the same loudness, no top (a voice behind a mask of dust, and 24 kHz is enough)
    f = (f'silenceremove=start_periods=1:start_threshold=-38dB,asetrate={int(48000 * k)},aresample={R},highpass=f=90,lowpass=f=5200,'
         'silenceremove=stop_periods=1:stop_duration=0.12:stop_threshold=-38dB')
    raw = subprocess.run(['ffmpeg', '-v', 'error', *cut, '-i', str(SRC / name), '-ac', '1', '-ar', '48000', '-af', f, '-f', 's16le', '-ar', str(R), '-'], capture_output=True, check=True).stdout
    x = array.array('h', raw)
    x = x[:int(R * 1.1)]
    loud = (sum(v * v for v in x) / len(x)) ** 0.5
    g = min(3600 / loud, 30000 / max(abs(v) for v in x))
    fade = int(R * 0.09)
    y = array.array('h', (int(v * g * min(1, (len(x) - j) / fade, j / 60)) for j, v in enumerate(x)))
    out = OUT / f'g{i + 1}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(R), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', '-map_metadata', '-1', str(out)], input=y.tobytes(), check=True)
    print(out.name, round(len(x) / R, 2), 's', out.stat().st_size)
