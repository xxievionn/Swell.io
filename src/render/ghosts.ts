import {DEATH, watched} from '../game/death';
import {hyp} from '../core/math';
import * as THREE from 'three';
import {set} from '../core/settings';
import {state} from '../core/state';
import {rad} from '../data/stats';
import {TEL} from '../dev/telemetry';
import {uiDt} from '../game/loop';
import {TP} from './camera';
import {M} from './engine';
import {RF} from './fast';
import {wrapA} from './light';
import {setObInst} from './obstacles';
import {worldScreen} from '../ui/droneHud';
import {SA} from '../world/assets';
import {ZON} from '../world/height';
import {segD} from '../world/ravines';

// anything standing between the camera and your tank turns into a faint ghost (like foliage dithering in big third-person games)
export const FADE = new Map();
export let fadeT = 0;
// (kept and reused: building one from scratch each time the camera passed a tree caused small hitches)
export const GPOOL = new Map();
/** writes only how near things are: with it first, a see-through tree is one even shape, not every leaf over every other. It counts as
 *  see-through itself, or it would be drawn before water and the storm and cut holes into them */
const veil = new THREE.MeshBasicMaterial({colorWrite: false, transparent: true});
/** a see-through copy of a model that is already on the graphics card, so nothing has to be built when one is needed */
export function glass(main: {geometry: THREE.BufferGeometry; material: any}[]) {
  const g = new THREE.Group();
  for (const p of main) {
    const m = p.material.clone();
    m.transparent = true;
    m.depthWrite = false;
    m.forceSinglePass = true;
    const a = new THREE.Mesh(p.geometry, veil),
      b = new THREE.Mesh(p.geometry, m);
    // after everything solid and after smoke, sparks and beams: whatever came later was cut off along the outline of the faded thing
    a.renderOrder = 8;
    b.renderOrder = 8.1;
    g.add(a, b);
  }
  return g;
}
export function ghostTake(o, op) {
  const k = o.kind + JSON.stringify(o.opts || 0);
  let L = GPOOL.get(k);
  if (!L) GPOOL.set(k, (L = {tpl: null, free: []}));
  let g = L.free.pop();
  const one = !g && RF.on ? RF.geo.get(k) : null;
  if (one) g = glass(one.main);
  else if (!g) {
    g = (L.tpl ??= SA.build(o.kind, o.opts)).clone();
    g.traverse((m: any) => {
      if (m.isMesh) {
        m.material = m.material.clone();
        m.material.transparent = true;
        m.material.depthWrite = false;
        m.castShadow = false;
      }
    });
    g.userData = {};
  }
  g.userData.pool = L;
  g.userData.op = op;
  g.traverse((m: any) => {
    if (m.isMesh && m.material !== veil) m.material.opacity = op;
  });
  return g;
}
export function ghostGive(g) {
  state.scene.remove(g);
  g.userData.pool.free.push(g);
}
export function ghostOf(o) {
  const g = ghostTake(o, 0.26);
  g.position.set(o.x, o.gz ?? 0, o.y);
  g.rotation.y = o.ry;
  g.scale.setScalar(o.r * o.vs);
  return g;
}
export function dropGhost(o, g) {
  ghostGive(g);
  if (M.ob[o.key] && o !== M.inBush && !(state.P && state.P.bush === o)) setObInst(o, o.off || (o.gone && !o.lie) ? 0 : 1);
}
export function clearFade() {
  for (const [o, g] of FADE) dropGhost(o, g);
  FADE.clear();
  if (typeof state.rav !== 'undefined')
    for (const v of state.rav)
      for (const b of v.br)
        if (b.mesh && (b.op !== 1 || b.sq !== 1)) {
          if (b.sy0) {
            b.sq = 1;
            b.sqT = null;
            b.mesh.scale.y = b.sy0;
            b.mesh.position.y = b.py0;
          }
          b.op = 1;
          b.mesh.traverse((m: any) => {
            if (m.isMesh) {
              m.material.opacity = 1;
              m.material.depthWrite = true;
              m.material.transparent = false;
            }
          });
        }
}
export function tpsFade(f, dt) {
  if (!set.tps || !f || (f.dead && f !== DEATH.P)) {
    if (FADE.size) clearFade();
    return;
  }
  if (set.bridgeSink !== false && !ZON)
    for (const v of state.rav)
      for (const b of v.br) {
        if (!b.mesh || b.sqT == null || b.sq === b.sqT) continue;
        b.sq += (b.sqT - b.sq) * Math.min(1, dt * 9);
        if (Math.abs(b.sqT - b.sq) < 0.004) b.sq = b.sqT;
        b.mesh.scale.y = b.sy0 * b.sq;
        b.mesh.position.y = b.py0 - (1 - b.sq) * 3;
      }
  if ((fadeT -= dt) > 0) return;
  fadeT = 0.12;
  const cx = state.camera.position.x,
    cy = state.camera.position.z,
    want = new Set<any>(),
    R0 = rad(f);
  // screen-space test: anything nearer than the tank whose on-screen box covers the tank or the crosshair fades too
  const fl = state.H / 2 / Math.tan((state.camera.fov * Math.PI) / 360),
    fxv = Math.cos(state.camYaw),
    fyv = Math.sin(state.camYaw),
    depth = (x, y) => (x - cx) * fxv + (y - cy) * fyv;
  const td = depth(f.x, f.y),
    [tsx, tsy] = worldScreen(f.x, f.y, R0 * 0.7, f.z),
    tr = (R0 * 1.4 * fl) / Math.max(60, td);
  const covers = (o: any, h: number): boolean => {
    const d = depth(o.x, o.y);
    if (d < 20 || d > td - R0 * 0.5) return false;
    const [sx, sy0] = worldScreen(o.x, o.y, 0),
      [, sy1] = worldScreen(o.x, o.y, h),
      w = (o.r * fl) / d;
    const top = Math.min(sy0, sy1),
      bot = Math.max(sy0, sy1),
      l = sx - w,
      r = sx + w,
      hit = (x, y, rad) => x + rad > l && x - rad < r && y + rad > top && y - rad < bot;
    return hit(tsx, tsy, tr) || hit(state.W / 2, state.H / 2, 16);
  };
  for (const o of state.obs.concat(state.decor)) {
    // nothing further off can be in between (the tank is never this far from the camera)
    if (o.x - cx > 1700 || cx - o.x > 1700 || o.y - cy > 1700 || cy - o.y > 1700) continue;
    if (o.pier || o.gone || o.off || o.lite || o === M.inBush || (o.r < 45 && !o.rock && !state.obs.includes(o))) continue;
    if (o.low) {
      if (stemOrCrown(o, cx, cy, f, covers)) want.add(o);
      continue;
    }
    const d = segD(o.x, o.y, cx, cy, f.x, f.y)[0],
      dc = hyp(o.x - cx, o.y - cy);
    if (
      (d < o.r * 1.05 + 12 || dc < o.r + 150 || (dc < 1400 && covers(o, o.r * (o.rock ? 1.4 : 2.2)))) &&
      hyp(o.x - f.x, o.y - f.y) > R0 * 0.6
    )
      want.add(o);
  }
  for (const o of state.decor) {
    if (o.pier || o.r >= 45 || o.gone || o.off) continue;
    const dc = hyp(o.x - cx, o.y - cy);
    if (dc < o.r + 110 || (o.kind === 'umbrella' && dc < 700 && covers(o, o.r * 1.7))) want.add(o);
  }
  // bridges: (default) stay solid and press flat when between camera and tank, railings sink while you're on the deck; old mode: see-through when they sit between camera and tank; railings thin out while you're on the deck
  for (const v of state.rav)
    for (const b of v.br) {
      if (!b.mesh || ZON) continue;
      const half = Math.max(b.len, b.w) / 2,
        d = segD(b.x, b.y, cx, cy, f.x, f.y)[0],
        dx = f.x - b.x,
        dy = f.y - b.y,
        on = Math.abs(dx * b.tx + dy * b.ty) < b.w / 2 && Math.abs(dx * b.nx + dy * b.ny) < b.len / 2;
      if (set.bridgeSink !== false) {
        const sq = on ? 0.4 : d < half * 0.75 ? 0.16 : 1;
        if (b.op !== 1) {
          b.op = 1;
          b.mesh.traverse((m: any) => {
            if (m.isMesh) {
              m.material.opacity = 1;
              m.material.depthWrite = true;
              m.material.transparent = false;
            }
          });
        }
        b.sqT = sq;
        continue;
      }
      b.sqT = null;
      if (b.sq !== 1) {
        b.sq = 1;
        b.mesh.scale.y = b.sy0;
        b.mesh.position.y = b.py0;
      }
      const tgt = on ? 0.55 : d < half * 0.75 ? 0.28 : 1;
      if (Math.abs(tgt - b.op) > 0.01) {
        b.op = tgt;
        b.mesh.traverse((m: any) => {
          if (m.isMesh) {
            m.material.opacity = tgt;
            m.material.depthWrite = tgt > 0.99;
            m.material.transparent = tgt < 0.99;
          }
        });
      }
    }
  for (const [o, g] of FADE)
    if (!want.has(o)) {
      dropGhost(o, g);
      FADE.delete(o);
    }
  for (const o of want)
    if (!FADE.has(o) && FADE.size < (o.low ? 14 : 8) && M.ob[o.key]) {
      setObInst(o, 0);
      const g = ghostOf(o);
      state.scene.add(g);
      FADE.set(o, g);
    }
  for (const [o, g] of FADE) {
    const dc = hyp(o.x - cx, o.y - cy) - o.r * o.vs * 0.6,
      op = dc < 120 ? 0 : dc < 380 ? (0.26 * (dc - 120)) / 260 : 0.26;
    if (Math.abs((g.userData.op ?? 0.26) - op) > 0.02) {
      g.userData.op = op;
      g.traverse((m: any) => {
        if (m.isMesh) m.material.opacity = op;
      });
    }
  }
}
/** a tree of the wood: only its thin stem is down here with you. The crown is in the way when the camera is up among the leaves */
function stemOrCrown(o: any, cx: number, cy: number, f: any, covers: (o: any, h: number) => boolean): boolean {
  const [d, px, py] = segD(o.x, o.y, cx, cy, f.x, f.y),
    dc = hyp(o.x - cx, o.y - cy);
  if (d < o.r + 10 || dc < o.r + 45 || (dc < 900 && covers(o, o.low))) return true;
  const top = state.camera.position.y,
    leaves = (o.gz ?? 0) + o.low - 25;
  if (top < leaves) return false;
  if (dc < o.wide + 150) return true;
  if (d > o.wide + 15) return false;
  // how high the line from the camera to your tank is where it passes this tree
  const k = hyp(px - cx, py - cy) / Math.max(1, hyp(f.x - cx, f.y - cy));
  return top + ((f.z || 0) - top) * Math.max(0, k - o.wide / 400) > leaves;
}
export function tpsLook(dx, mouseIn?) {
  const fw = !mouseIn && set.assist && TP.tgt && !TP.tgt.sh ? 0.6 : 1;
  TP.fr = (TP.fr ?? 1) + (fw - (TP.fr ?? 1)) * Math.min(1, (uiDt || 0.016) * 10);
  dx *= mouseIn ? 1 : TP.fr;
  state.camYaw = wrapA(state.camYaw + dx);
  TP.lastLook = state.now;
  if (TEL.cur) {
    TEL.cur.cam.turn += Math.abs(dx);
  }
}
/** bushes with somebody else in them, and how solid each one still looks */
const PEEKED = new Map<any, {g: THREE.Group | null; op: number}>();
const THIN = 0.38,
  /** the nearest few are enough: further off nobody could tell */
  MOST = 10;
/** the island is made anew: the bushes are gone, their copies go back into the box */
export function clearSeen() {
  for (const s of PEEKED.values()) if (s.g) ghostGive(s.g);
  PEEKED.clear();
}
/** a bush turns to glass as soon as another tank is in it, so nobody can sit in one unseen. It thins out and closes again softly */
export function seeInto(dt: number) {
  const c = state.camera.position,
    far = (o: any) => hyp(o.x - c.x, o.y - c.z),
    want = new Set<any>();
  if (set.softBush !== false)
    for (const t of state.tanks) if (t !== state.P && !t.dead && t.bush && !(t.drop > 0) && far(t.bush) < 4500) want.add(t.bush);
  const on = want.size > MOST ? new Set([...want].sort((a, b) => far(a) - far(b)).slice(0, MOST)) : want;
  for (const o of on) if (!PEEKED.has(o) && M.ob[o.key]) PEEKED.set(o, {g: null, op: 1});
  for (const [o, s] of PEEKED) {
    const other = o === M.inBush || FADE.has(o); // it is glass already: you are in it, or it stands right in front of the camera
    s.op += ((on.has(o) ? THIN : 1) - s.op) * Math.min(1, dt * 9);
    const shut = !on.has(o) && s.op > 0.96;
    if (other || shut) {
      if (s.g) ghostGive(s.g);
      s.g = null;
      if (other) s.op = THIN;
      else setObInst(o, 1);
      if (shut || !on.has(o)) PEEKED.delete(o);
      continue;
    }
    if (!s.g) {
      s.g = ghostTake(o, s.op);
      s.g.position.set(o.x, o.gz ?? 0, o.y);
      s.g.rotation.y = o.ry;
      s.g.scale.setScalar(o.r * o.vs);
      state.scene.add(s.g);
      setObInst(o, 0);
    } else if (Math.abs(s.g.userData.op - s.op) > 0.01) {
      s.g.userData.op = s.op;
      s.g.traverse((m: any) => {
        if (m.isMesh && m.material !== veil) m.material.opacity = s.op;
      });
    }
  }
}
export function syncBush() {
  // (once you are out: the one around your wreck, or around whoever you watch)
  const f = !state.P?.dead ? state.P : DEATH.P === state.P ? watched() : null,
    b = f?.bush ?? null;
  if (b === M.inBush) return;
  if (M.inBush && M.ob[M.inBush.key] && !FADE.has(M.inBush)) setObInst(M.inBush, 1);
  if (M.ghostG) {
    ghostGive(M.ghostG);
    M.ghostG = null;
  }
  if (b && M.ob[b.key]) {
    setObInst(b, 0);
    const g = ghostTake(b, 0.3);
    g.position.set(b.x, b.gz ?? 0, b.y);
    g.rotation.y = b.ry;
    g.scale.setScalar(b.r * b.vs);
    state.scene.add(g);
    M.ghostG = g;
  }
  M.inBush = b;
}
