#!/usr/bin/env python3
"""Cuts Spencer's "Explosion Sound Effects.mp3" into the game's bangs.  python3 tools/bangs.py <file.mp3>
Nothing is done to the sounds themselves: no equalizer, no compression. Left and right are the same in the file, so one channel is enough."""
import subprocess, sys
from pathlib import Path

OUT = Path(__file__).parent.parent / 'src/assets/bang'
OUT.mkdir(exist_ok=True)
# name: from, to (seconds). The silence before a bang goes: a shot has to be heard at once (what the mp3 adds is skipped in audio/bang.ts)
for name, (a, b) in {'down1': (1.19, 3.86), 'down2': (4.93, 9.16), 'down3': (16.34, 20.05), 'shot': (9.92, 11.66), 'heavy': (12.95, 15.56)}.items():
    f = OUT / (name + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(a), '-to', str(b), '-i', sys.argv[1], '-ac', '1', '-af', f'afade=t=out:st={b - a - 0.06}:d=0.06',
                    '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '112k', '-map_metadata', '-1', str(f)], check=True)
    print(name, f.stat().st_size)
