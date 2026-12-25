// What the game calls out while you play, painted like the panels: words on a brush stroke, and a red blade on the side you were hit from.
// Read out of the corner of your eye, so it is big, bright at once, and gone soon.
import {styleOn} from '../core/artStyle';
import {uctx} from '../core/dom';
import {state} from '../core/state';
import {hyp3} from '../core/math';
import {rad} from '../data/stats';
import {coarse} from '../input/devices';
import {FB} from '../input/aim';
import {wrapA} from '../render/light';

/** marks around the crosshair grow with a big window: at 1440 lines they were lost in the picture */
/** the whole display grows with a big window: made for 1080 lines, it was a third smaller on a 1440 screen. Places worked out in window dots
 *  have to be divided by it (styles/art.css, `zoom`) */
export const hudK = () => (coarse || !styleOn() ? 1 : Math.max(1, Math.min(1.5, state.H / 1080, state.W / 1700)));
let told = 0;
export function hudSize() {
  const k = Math.round(hudK() * 100) / 100;
  if (k !== told) document.body.style.setProperty('--hud', String((told = k)));
}
export const signScale = () => Math.max(1, Math.min(1.4, state.H / 900));

const BIG = 'px "Black Ops One",system-ui,sans-serif',
  STRANDS = 15;
/** one broad stroke of dark paint, `w` wide on both sides of (x, y); k: how much of it is there already */
function stroke(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number, seed: number) {
  const s = h / STRANDS,
    left: number[] = [],
    right: number[] = [];
  for (let i = 0; i < STRANDS; i++) {
    // every bristle starts and ends somewhere else, the ones at the edges sooner
    const e = Math.abs(i - (STRANDS - 1) / 2) / STRANDS,
      a = Math.sin(seed + i * 12.99) * 0.5 + 0.5,
      b = Math.sin(seed + i * 78.23) * 0.5 + 0.5;
    left.push(x - w + a * a * h * 0.34 + e * e * e * h * 3);
    right.push(x + w - b * b * h * 0.6 - e * e * e * h * 3.6);
  }
  // round the outside once, each bristle ending in a point: sharp steps looked like blocks
  const y0 = y - h / 2,
    l0 = left[0],
    X = (v: number) => l0 + (v - l0) * k;
  c.beginPath();
  c.moveTo(left[0] + h * 0.12, y0);
  for (let i = 0; i < STRANDS; i++) {
    c.lineTo(X(right[i]), y0 + (i + 0.35) * s);
    c.lineTo(X(right[i] - h * 0.1), y0 + (i + 1) * s);
  }
  for (let i = STRANDS - 1; i >= 0; i--) {
    c.lineTo(left[i] + h * 0.07, y0 + (i + 1) * s);
    c.lineTo(left[i], y0 + (i + 0.6) * s);
  }
  c.closePath();
  c.fill();
}
let seed = 0,
  last: object | null = null;
/** k: 0 to 1 through its life. "LEVEL 24 · NEW GUN READY" becomes a title with a line below it */
export function drawCall(o: {txt: string; c?: string; t: number; ms: number}, y: number) {
  const c = uctx,
    t = performance.now() - o.t,
    out = Math.max(0, Math.min(1, (o.ms - t) / 260)),
    // (four sizes in the first tenth of a second, then it stands still)
    pop = 1 + 0.22 * Math.max(0, 1 - t / 130) ** 2,
    at = o.txt.indexOf(' · '),
    head = at > 0 ? o.txt.slice(0, at) : o.txt,
    sub = at > 0 ? o.txt.slice(at + 3) : '',
    S = Math.min(signScale(), state.W / 900),
    x = state.W / 2;
  if (last !== o) {
    last = o;
    seed = Math.random() * 99;
  }
  c.save();
  c.globalAlpha = out;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  let hs = 36 * S,
    ss = 18 * S;
  const room = state.W * (state.W < 1500 ? 0.48 : 0.6); // (beside the leaderboard)
  c.font = hs + BIG;
  let hw = c.measureText(head).width;
  if (hw > room) {
    hs *= room / hw;
    hw = room;
  }
  c.font = `800 ${ss}px Inter,system-ui,sans-serif`;
  let sw = sub ? c.measureText(sub).width : 0;
  if (sw > room) {
    ss *= room / sw;
    sw = room;
  }
  const w = Math.max(hw, sw) / 2 + 74 * S,
    h = (sub ? 82 : 58) * S,
    k = 1 - Math.max(0, 1 - t / 150) ** 3;
  c.fillStyle = 'rgba(13,20,22,.8)';
  stroke(c, x, y, w, h, k, seed);
  // a lick of the colour under it
  c.fillStyle = o.c || '#e9efe4';
  c.globalAlpha = out * 0.95;
  const lw = (w - 60 * S) * k;
  c.fillRect(x - lw, y + h / 2 - 5 * S, lw * 2, 2.5 * S);
  c.globalAlpha = out;
  c.translate(x, y + (sub ? -13 * S : -1));
  c.scale(pop, pop);
  c.font = hs + BIG;
  c.fillStyle = 'rgba(4,7,8,.7)';
  c.fillText(head, 0, 2.5 * S);
  c.fillStyle = o.c || '#e9efe4';
  c.fillText(head, 0, 0);
  if (sub) {
    c.font = `800 ${ss}px Inter,system-ui,sans-serif`;
    c.fillStyle = '#f4efdc';
    c.fillText(sub, 0, 29 * S);
  }
  c.restore();
}

/** nothing can hurt you yet: a glass bubble over the tank that thins out as it runs down, and the seconds in a small sign */
export function drawShield(c: CanvasRenderingContext2D, x: number, y: number, left: number, tn: number) {
  const K = hudK(),
    P = state.P,
    cam = state.camera,
    // as big as the tank is in this picture
    far = hyp3(cam.position.x - P.x, cam.position.z - P.y, cam.position.y - (P.z || 0)),
    r = (rad(P) * 1.75 * state.H) / (2 * Math.tan((cam.fov * Math.PI) / 360) * Math.max(60, far)),
    a = Math.min(1, left),
    g = c.createRadialGradient(x, y, r * 0.55, x, y, r);
  g.addColorStop(0, 'rgba(143,232,255,0)');
  g.addColorStop(0.82, 'rgba(143,232,255,.16)');
  g.addColorStop(0.97, 'rgba(190,243,255,.5)');
  g.addColorStop(1, 'rgba(190,243,255,0)');
  c.save();
  c.globalAlpha = a;
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, 6.283);
  c.fill();
  // a glint that wanders along the upper edge
  const at = -2.2 + 0.35 * Math.sin(tn / 900);
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(240,253,255,.75)';
  c.lineWidth = 3 * K;
  c.beginPath();
  c.arc(x, y, r * 0.88, at - 0.32, at + 0.32);
  c.stroke();
  const tx = `Shield ${Math.ceil(left)} s`;
  c.font = `800 ${Math.round(14 * K)}px Inter,system-ui,sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const w = c.measureText(tx).width / 2 + 10 * K,
    ty = y - r - 15 * K;
  c.fillStyle = 'rgba(13,20,22,.78)';
  c.fillRect(x - w, ty - 12 * K, w * 2, 24 * K);
  c.fillStyle = '#8fe8ff';
  c.fillRect(x - w, ty + 10 * K, w * 2, 2 * K);
  c.fillStyle = '#e6fbff';
  c.fillText(tx, x, ty);
  c.restore();
}

/** where you were hit from: a blade, thick in the middle, white-hot at first. Several hits from one side are one blade */
export function drawHurt(c: CanvasRenderingContext2D, tn: number) {
  const S = signScale(),
    R = Math.min(state.W, state.H) * 0.27,
    done: number[] = [];
  for (let i = FB.dmg.length - 1; i >= 0; i--) {
    const d = FB.dmg[i],
      t = tn - d.t,
      a = wrapA(d.a - state.camYaw);
    if (done.some(q => Math.abs(wrapA(q - a)) < 0.35)) continue;
    done.push(a);
    const fade = t < 450 ? 1 : 1 - (t - 450) / 850,
      hot = Math.max(0, 1 - t / 160),
      wide = 0.34 + 0.16 * d.w,
      thick = (13 + 15 * d.w) * S * (1 + 0.5 * hot),
      r = R + 10 * S * hot,
      blade = (grow: number) => {
        c.beginPath();
        c.arc(0, 0, r - grow, -wide - grow / r, wide + grow / r);
        for (let j = 0; j <= 12; j++) {
          const u = 1 - j / 6,
            g = wide + grow / r;
          c.lineTo(Math.cos(u * g) * (r + grow + thick * (1 - u * u)), Math.sin(u * g) * (r + grow + thick * (1 - u * u)));
        }
        c.closePath();
        c.fill();
      };
    c.save();
    c.translate(state.W / 2, state.H / 2);
    c.rotate(a - Math.PI / 2);
    c.globalAlpha = fade * 0.3;
    c.fillStyle = '#1a0504';
    blade(3 * S);
    c.globalAlpha = fade * 0.45;
    blade(1.4 * S);
    c.globalAlpha = fade * (0.72 + 0.28 * d.w);
    // glowing along the side that faces you, burnt out towards the back
    const g = c.createRadialGradient(0, 0, r - 2, 0, 0, r + thick),
      hg = Math.round(66 + 180 * hot);
    g.addColorStop(0, `rgb(255,${Math.min(255, hg + 70)},${Math.min(255, hg + 30)})`);
    g.addColorStop(0.18, `rgb(255,${hg - 14},${Math.round(30 + 170 * hot)})`);
    g.addColorStop(1, 'rgba(196,14,8,.8)');
    c.fillStyle = g;
    blade(0);
    c.restore();
  }
}
export const signsOn = () => styleOn();
