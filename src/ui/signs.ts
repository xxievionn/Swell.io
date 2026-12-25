// What the game calls out while you play: words between two thin lines, and a red arc on the side you were hit from.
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

const BIG = 'px "TN Title",sans-serif',
  SMALL = 'px "Barlow Condensed",sans-serif';
/** t: from 0 to 1 through its life. "LEVEL 24 · NEW GUN READY" becomes a title between two thin lines, with the rest below it */
export function drawCall(o: {txt: string; c?: string; t: number; ms: number}, y: number) {
  const c = uctx,
    t = performance.now() - o.t,
    out = Math.max(0, Math.min(1, (o.ms - t) / 260)),
    // (open in a sixth of a second, then it stands still)
    k = 1 - Math.max(0, 1 - t / 160) ** 3,
    at = o.txt.indexOf(' · '),
    head = at > 0 ? o.txt.slice(0, at) : o.txt,
    sub = at > 0 ? o.txt.slice(at + 3) : '',
    S = Math.min(signScale(), state.W / 900),
    x = state.W / 2,
    col = !o.c || /^#f(f|2|e)[a-d]/i.test(o.c) ? '#eef0ee' : o.c;
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  let hs = 34 * S,
    ss = 19 * S;
  const room = state.W * (state.W < 1500 ? 0.48 : 0.6), // (beside the leaderboard)
    set = (px: number, f: string, gap: number) => {
      c.font = (f === BIG ? '' : '600 ') + px + f;
      c.letterSpacing = (px * gap).toFixed(1) + 'px';
    };
  set(hs, BIG, 0.08);
  let hw = c.measureText(head).width;
  if (hw > room) {
    hs *= room / hw;
    hw = room;
  }
  set(ss, SMALL, 0.08);
  let sw = sub ? c.measureText(sub).width : 0;
  if (sw > room) {
    ss *= room / sw;
    sw = room;
  }
  const w = (Math.max(hw, sw) / 2 + 130 * S) * (0.7 + 0.3 * k),
    h = (sub ? 78 : 54) * S,
    // everything fades out to both sides
    side = (rgb: string, a: number) => {
      const g = c.createLinearGradient(x - w, 0, x + w, 0);
      for (const [p, q] of [
        [0, 0],
        [0.3, a],
        [0.7, a],
        [1, 0],
      ])
        g.addColorStop(p, `rgba(${rgb},${q})`);
      return g;
    };
  c.globalAlpha = out * k;
  c.fillStyle = side('8,11,13', 0.68);
  c.fillRect(x - w, y - h / 2, w * 2, h);
  c.fillStyle = side('255,255,255', 0.34);
  c.fillRect(x - w, y - h / 2, w * 2, 1);
  c.fillRect(x - w, y + h / 2 - 1, w * 2, 1);
  c.globalAlpha = out * Math.min(1, t / 90);
  c.fillStyle = col;
  set(hs, BIG, 0.08);
  c.fillText(head, x + hs * 0.04, y + (sub ? -11 * S : 1.5 * S));
  if (sub) {
    set(ss, SMALL, 0.08);
    c.fillStyle = '#e8a736';
    c.fillText(sub, x + ss * 0.04, y + 19 * S);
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
  c.font = `600 ${Math.round(16 * K)}px "Barlow Condensed",sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const w = c.measureText(tx).width / 2 + 10 * K,
    ty = y - r - 15 * K;
  c.fillStyle = 'rgba(13,16,18,.66)';
  c.fillRect(x - w, ty - 12 * K, w * 2, 24 * K);
  c.fillStyle = '#e6fbff';
  c.fillText(tx, x, ty);
  c.restore();
}

/** where you were hit from: an arc of red light, bright at once and gone within a second. Several hits from one side are one arc */
export function drawHurt(c: CanvasRenderingContext2D, tn: number) {
  const S = signScale(),
    R = Math.min(state.W, state.H) * 0.28,
    done: number[] = [];
  for (let i = FB.dmg.length - 1; i >= 0; i--) {
    const d = FB.dmg[i],
      t = tn - d.t,
      a = wrapA(d.a - state.camYaw);
    if (done.some(q => Math.abs(wrapA(q - a)) < 0.35)) continue;
    done.push(a);
    const fade = t < 420 ? 1 : 1 - (t - 420) / 880,
      hot = Math.max(0, 1 - t / 160),
      wide = 0.36 + 0.18 * d.w,
      thick = (20 + 22 * d.w) * S,
      line = (3 + 3 * d.w) * S;
    c.save();
    c.translate(state.W / 2, state.H / 2);
    c.rotate(a);
    // brightest in the middle, nothing at the ends. (Up is where it points before it is turned)
    const lit = (k: number) => {
      const g = c.createLinearGradient(-Math.sin(wide) * R, 0, Math.sin(wide) * R, 0),
        gb = Math.round(48 + 170 * hot);
      for (const [p, q] of [
        [0, 0],
        [0.32, 0.8],
        [0.5, 1],
        [0.68, 0.8],
        [1, 0],
      ])
        g.addColorStop(p, `rgba(${Math.round(226 + 29 * hot)},${gb},${Math.round(gb * 0.8)},${q * k})`);
      return g;
    };
    const arc = (r: number, w: number, k: number) => {
      c.strokeStyle = lit(k);
      c.lineWidth = w;
      c.beginPath();
      c.arc(0, 0, r, -Math.PI / 2 - wide, -Math.PI / 2 + wide);
      c.stroke();
    };
    c.globalAlpha = Math.max(0, fade) * (0.7 + 0.3 * d.w);
    // a soft glow outwards in four steps, and the sharp edge towards you
    for (let j = 4; j > 0; j--) arc(R + (thick * j) / 8, (thick * j) / 4, 0.13);
    arc(R, line, 1);
    c.restore();
  }
}
export const signsOn = () => styleOn();
