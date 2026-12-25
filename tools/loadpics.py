#!/usr/bin/env python3
"""The pictures of the loading screens: real screenshots of the game (2560x1440), as the drone's worn-out tape shows them.
python3 tools/loadpics.py <folder with town.jpg base.jpg lake.jpg storm.jpg drop.jpg>      needs pillow, numpy and playwright
What stands still is put into the picture here: colours that smear sideways and come late, the green lean of an old sensor, and the boxes the
camera draws round what it follows. What moves (grain, the crease, the skips, the clock) is laid over it by styles/loading.css."""
import base64, io, sys
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).parent.parent
OUT = ROOT / 'src/assets/loading'
W, H = 2560, 1440
# what it follows: label, and the box in 640ths of the width
MARKS = {
    'town': [('TRK 01  HORNET', 126, 176, 292, 296), ('HOSTILE 02', 164, 97, 230, 141), ('HOSTILE 03', 236, 88, 292, 122)],
    'base': [('TRK 01  BASIC', 122, 162, 268, 308), ('HOSTILE 02', 46, 134, 132, 192), ('HOSTILE 03', 252, 91, 320, 130), ('HOSTILE 04', 410, 92, 474, 132)],
    'lake': [('TRK 01  CLUSTER BOMB', 128, 162, 286, 296), ('HOSTILE 02', 38, 141, 136, 194), ('HOSTILE 04', 367, 86, 426, 124)],
    'storm': [('TRK 01  HORNET', 122, 180, 288, 298), ('HOSTILE 02', 270, 122, 336, 174)],
    'drop': [('TRK 01  ALT 144 M', 74, 58, 202, 134), ('TRK 02', 400, 112, 468, 162), ('TRK 03', 148, 142, 198, 187), ('TRK 04', 566, 108, 618, 142)],
}
DRAW = """async ([marks,font])=>{const f=new FontFace('B',`url(${font})`);await f.load();document.fonts.add(f);const c=document.createElement('canvas');c.width=2560;c.height=1440;
const g=c.getContext('2d'),K=4;g.strokeStyle=g.fillStyle='rgba(228,241,224,.9)';g.lineWidth=4;g.shadowColor='rgba(6,12,8,.75)';g.shadowBlur=7;marks.forEach(([l,a,b,d,e],n)=>{[a,b,d,e]=[a,b,d,e].map(v=>v*K);const q=Math.min(60,(d-a)*.2);
for(const[x,y,s,t]of[[a,b,1,1],[d,b,-1,1],[a,e,1,-1],[d,e,-1,-1]]){g.beginPath();g.moveTo(x+s*q,y);g.lineTo(x,y);g.lineTo(x,y+t*q);g.stroke()}
g.font=`${n?30:40}px B`;n?g.fillText(l,a,e+34):g.fillText(l,a,b-14)});return c.toDataURL('image/png').split(',')[1]}"""


def smear(q):
    """a colour channel: late, and smeared over 1% of the width"""
    n, late = 26, 9
    p = np.pad(q, ((0, 0), (n + late, n)), mode='edge')
    s = np.cumsum(p, axis=1)
    return ((s[:, n:] - s[:, :-n]) / n)[:, : q.shape[1]]


raw = Path(sys.argv[1])
font = 'data:font/woff2;base64,' + base64.b64encode((ROOT / 'src/assets/fonts/barlow-condensed-600.woff2').read_bytes()).decode()
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
dark = 1 - 0.75 * ((xx / W - 0.5) ** 2 + (yy / H - 0.5) ** 2)
with sync_playwright() as p:
    chrome = '/usr/bin/google-chrome'
    b = p.chromium.launch(args=['--no-sandbox'], executable_path=chrome if Path(chrome).exists() else None)
    page = b.new_page()
    for name, marks in MARKS.items():
        a = Image.open(raw / (name + '.jpg')).convert('RGB').resize((W, H), Image.LANCZOS)
        hud = Image.open(io.BytesIO(base64.b64decode(page.evaluate(DRAW, [marks, font]))))
        a.paste(hud, (0, 0), hud)
        c = np.asarray(a, np.float32) / 255
        y = c @ np.array([0.299, 0.587, 0.114], np.float32)
        i = smear(c @ np.array([0.596, -0.274, -0.322], np.float32)) * 0.9
        q = smear(c @ np.array([0.211, -0.523, 0.312], np.float32)) * 0.9
        # the edges ring a little, like on every recorder
        y = y + 0.35 * (y - (np.roll(y, 3, 1) + np.roll(y, -3, 1)) / 2)
        c = np.stack([y + 0.956 * i + 0.621 * q, y - 0.272 * i - 0.647 * q, y - 1.106 * i + 1.703 * q], 2)
        c = c * 0.86 + y[..., None] * np.array([0.86, 1.08, 0.92], np.float32) * 0.14
        c = ((c - 0.5) * 1.12 + 0.49 + np.array([0.002, 0.01, 0.005], np.float32)) * dark[..., None]
        f = OUT / (name + '.webp')
        Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(f, quality=int(sys.argv[2]) if len(sys.argv) > 2 else 58, method=6)
        print(name, f.stat().st_size)
    b.close()

# the snow that lies over it: a tile of white and black specks, most of them hardly there
n = np.random.default_rng(7).random((192, 192))
tile = Image.fromarray((n * 16).astype(np.uint8), 'P')
tile.putpalette(sum(([0, 0, 0] if i < 8 else [235, 255, 240] for i in range(16)), []))
tile.save(OUT / 'grain.png', transparency=bytes(int(255 * (0.2 if i < 8 else 0.17) * (abs(i - 7.5) / 7.5) ** 1.8) for i in range(16)), bits=4, optimize=True)
print('grain', (OUT / 'grain.png').stat().st_size)
