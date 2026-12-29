// A tree goes over when shells have cut it through, a thin one also when a tank drives into it. Only how it looks: that it is gone, and for whom,
// is decided in junk.ts like for a car. It falls to the side of the way the tank is going, or away from who shot it, and lies flat, because what
// players hate about falling trees is that they land on the tank and hang in the picture (docs/woods.md).
import {sfx} from '../audio/sfx';
import {hyp} from '../core/math';
import {state} from '../core/state';
import {rad} from '../data/stats';
import {chips} from '../render/dirt';
import {setObInst} from '../render/obstacles';
import {groundZ} from '../world/height';
import {FRAIL, TIMBER} from '../world/junk';
import {rocksNear} from '../world/nearby';
import {segD} from '../world/ravines';

const /** where the stem breaks: the stump keeps this much */ CUT = 0.14;
interface Fall {
  o: any;
  /** towards where */
  dir: number;
  /** how far it has leant over, how fast, and where it comes to rest */
  t: number;
  w: number;
  end: number;
  down: boolean;
}
let falling: Fall[] = [];
export const noFalls = () => void (falling = []);

/** the way it can fall without ending on another trunk or on somebody, if there is one among these */
function clearWay(o: any, ways: number[]): number {
  const S = o.r * o.vs,
    L = S * TIMBER[o.kind].long;
  let best = ways[0],
    most = -1e9;
  ways.forEach((a, i) => {
    const x = o.x + Math.cos(a) * L,
      y = o.y + Math.sin(a) * L;
    let v = -i * 8;
    for (const r of rocksNear(o.x, o.y, L)) {
      if (r === o || r.gone || Math.abs(r.x - o.x) > L + 60 || Math.abs(r.y - o.y) > L + 60) continue;
      const gap = segD(r.x, r.y, o.x, o.y, x, y)[0] - r.r;
      if (gap < 14) v -= 14 - gap;
    }
    for (const t of state.tanks) {
      if (t.dead || Math.abs(t.x - o.x) > L + 60 || Math.abs(t.y - o.y) > L + 60) continue;
      const gap = segD(t.x, t.y, o.x, o.y, x, y)[0] - rad(t);
      if (gap < 40) v -= (40 - gap) * (t === state.P ? 6 : 2);
    }
    if (v > most) {
      most = v;
      best = a;
    }
  });
  return best;
}
/** src: who shot at it last, if that is known */
export function topple(o: any, src: any, quiet: boolean) {
  let ways: number[] | null = null,
    w = 0.35;
  if (!quiet) {
    let near: any = null,
      nd = 1e9;
    for (const t of state.tanks) {
      const d = t.dead ? 1e9 : hyp(t.x - o.x, t.y - o.y) - rad(t);
      if (d < nd) {
        nd = d;
        near = t;
      }
    }
    if (near && nd < o.r + 45) {
      // run over. (Another player's tank is moved by hand and may have no speed of its own)
      const v = hyp(near.vx || 0, near.vy || 0),
        a = v > 20 ? Math.atan2(near.vy, near.vx) : Math.atan2(o.y - near.y, o.x - near.x),
        side = Math.sin(Math.atan2(o.y - near.y, o.x - near.x) - a) >= 0 ? 1 : -1;
      ways = [1.15, 1.45, 0.9, -1.15, -1.45, -0.9].map(q => a + q * side);
      w = 0.7 + Math.min(0.6, v / 400);
    } else if (src && src.x != null) {
      const a = Math.atan2(o.y - src.y, o.x - src.x);
      ways = [0.25, -0.25, 0.8, -0.8, 1.4, -1.4].map(q => a + q);
    }
  }
  ways ??= [0, 1, 2, 3, 4, 5].map(i => o.ry + i * 1.05);
  const dir = clearWay(o, ways),
    L = o.r * o.vs * TIMBER[o.kind].long,
    g = groundZ(o.x, o.y),
    // it comes to rest on whatever is highest under it
    rise = Math.max(...[0.3, 0.5, 0.7, 0.9].map(q => (groundZ(o.x + Math.cos(dir) * L * q, o.y + Math.sin(dir) * L * q) - g) / (L * q))),
    end = Math.max(1, Math.min(2, 1.571 - Math.atan(rise))),
    f: Fall = {o, dir, t: 0.03, w, end, down: false};
  if (quiet) {
    f.t = end;
    pose(f);
    return;
  }
  pose(f);
  const S = o.r * o.vs,
    z = o.gz + S * CUT;
  chips(o.x, o.y, z, [TIMBER[o.kind].bark, '#e6dcc0', '#c9b48a'], 12, 4, 0, 0, 0.8);
  chips(o.x, o.y, o.gz + S * 2, TIMBER[o.kind].leaves, 10, 5, 0, 0, 0.7);
  sfx.smash(o.x, o.y, 'wood', FRAIL[o.kind] ? 0.9 : 1);
  falling.push(f);
}
/** draws it, leant over by t. Its crown is pressed flat as it lands, so nobody drives around in leaves */
function pose(f: Fall) {
  const o = f.o,
    k = o.r * o.vs,
    m: Float32Array = (o.lie ??= new Float32Array(16)),
    c = Math.cos(f.t),
    s = Math.sin(f.t),
    ax = Math.sin(f.dir),
    az = -Math.cos(f.dir),
    cy = Math.cos(o.ry),
    sy = Math.sin(o.ry),
    q = Math.max(0, Math.min(1, (f.t - 0.75) / (f.end - 0.75))),
    lies = q * q * (3 - 2 * q),
    // (the big ones even flatter: their stem alone would be as high as a tank)
    flat = 1 - (FRAIL[o.kind] ? 0.7 : 0.8) * lies;
  // turned the way it stood, then over: around the level line across `dir`
  const put = (i: number, x: number, y: number, z: number, high: number) => {
    const d = (ax * x + az * z) * (1 - c);
    m[i] = (x * c - az * y * s + ax * d) * k;
    m[i + 1] = (y * c + (az * x - ax * z) * s) * k * high;
    m[i + 2] = (z * c + ax * y * s + az * d) * k;
    m[i + 3] = 0;
  };
  put(0, cy, 0, -sy, flat);
  put(4, 0, 1, 0, 1);
  put(8, sy, 0, cy, flat);
  // off its stump, and the stem half in the grass: a tank rolls over it
  const out = k * CUT * (0.15 + 0.85 * lies);
  m[12] = o.x + Math.cos(f.dir) * out;
  m[13] = o.gz + (groundZ(o.x, o.y) + k * 0.045 - o.gz) * lies + k * 0.06 * Math.sin(3.14 * lies);
  m[14] = o.y + Math.sin(f.dir) * out;
  m[15] = 1;
  setObInst(o, 1);
}
/** dt: seconds since the last picture */
export function timberTick(dt: number) {
  let j = 0;
  for (const f of falling) {
    const o = f.o;
    if (!o.gone) continue;
    // (short steps, so that it takes as long at 30 pictures a second as at 240)
    for (let left = Math.min(dt, 0.25); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      // (a big one takes its time)
      f.w += (FRAIL[o.kind] ? 6.2 : 4.4) * Math.sin(f.t) * h;
      f.t += f.w * h;
      if (f.t < f.end) continue;
      f.t = f.end;
      if (f.down) {
        f.w = 0;
        break;
      }
      // it lands: once more up a little, and still
      f.down = true;
      f.w *= -0.16;
      const S = o.r * o.vs;
      for (const [q, n] of [
        [0.48, 5],
        [0.72, 12],
        [0.93, 7],
      ].map(([q, n]) => [q * TIMBER[o.kind].long, n])) {
        const x = o.x + Math.cos(f.dir) * S * q,
          y = o.y + Math.sin(f.dir) * S * q;
        chips(x, y, groundZ(x, y) + 10, TIMBER[o.kind].leaves, n, 5, 0, 0, 0.75);
      }
      sfx.smash(o.x + Math.cos(f.dir) * S * 2, o.y + Math.sin(f.dir) * S * 2, 'soft', 0.8);
    }
    pose(f);
    if (!(f.down && f.w === 0)) falling[j++] = f;
  }
  falling.length = j;
}
