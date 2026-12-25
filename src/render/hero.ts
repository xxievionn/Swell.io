// The title screen: your own tank, parked somewhere pretty on the island, with the camera drifting around it.
import {myLook, dressTank} from '../data/cosmetics';
import {CL} from '../data/guns';
import {maxHp, rad} from '../data/stats';
import {me} from '../game/account';
import {hyp, rnd} from '../core/math';
import {cam, state} from '../core/state';
import {mouse} from '../input/devices';
import {mkTank, setClass} from '../sim/tanks';
import {inRock} from '../world/cover';
import {clearSpot} from '../world/crates';
import {DAY} from '../world/daytime';
import {groundZ, surfZ} from '../world/height';
import {dry, lakeAt, topOfLand} from '../world/land';
import {centres, lookAt} from '../world/live';
import {towns} from '../world/towns';
import {inWall} from '../world/walls';
import {clearTick} from './clear';
import {camR} from './engine';
import {roomLight} from './light';

/** `look`: which way the camera looks */
export const HERO = {t: null as any, look: 0, at: 0, mx: 0, my: 0};
export const heroOn = () => !!HERO.t && !state.P && state.spect === HERO.t;

/** how good a picture this place makes. The more there is to see behind the tank, the better */
function view(x: number, y: number, a: number): number {
  const c = Math.cos(a),
    s = Math.sin(a),
    z = groundZ(x, y);
  // between the camera and the tank there may be nothing at all, and right behind it nothing big
  for (let d = -420; d <= 260; d += 60) {
    const px = x + c * d,
      py = y + s * d;
    if (!clearSpot(px, py, d < 0 ? 90 : 60) || inRock(px, py, 60) || topOfLand(px, py) > z + (d < 0 ? 24 : 60)) return -1;
  }
  let n = 0;
  for (let d = 500; d <= 3400; d += 220)
    for (const w of [-0.24, 0, 0.24]) {
      const px = x + Math.cos(a + w) * d,
        py = y + Math.sin(a + w) * d,
        h = topOfLand(px, py) - z;
      if (lakeAt(px, py)) n += 1.4;
      // a hill in the way hides the rest
      if (h > 90 + d * 0.06) n -= 2;
      else if (h > 40) n += 0.25;
    }
  for (const t of towns) {
    const d = hyp(t.x - x, t.y - y),
      off = Math.abs(Math.atan2(Math.sin(Math.atan2(t.y - y, t.x - x) - a), Math.cos(Math.atan2(t.y - y, t.x - x) - a)));
    if (d > t.r + 500 && d < t.r + 3600 && off < 0.5) n += 9;
  }
  // the sun over the camera's shoulder, a little to the side: it lights the tank and leaves shape in the shadows
  return n + 3 * Math.cos(a - sunWay() - Math.PI + 0.9);
}
// (the same way round as sunOver in camera.ts)
const sunWay = () => Math.atan2(350 * Math.sin(DAY.p * 6.283) + 200, -900 * Math.cos(DAY.p * 6.283));
/** puts the tank on the island behind the menu */
export function heroIn() {
  const old = HERO.t,
    c = centres()[0],
    last = me.runs[0]?.c,
    t = mkTank(false, 1, '');
  if (last && CL[last] && last !== 'basic') setClass(t, last);
  t.hp = maxHp(t);
  dressTank(t, myLook());
  let best: [number, number, number] = [c.x, c.y, 0],
    most = -99;
  for (let i = 0; i < 420; i++) {
    const a = rnd(0, 6.283),
      d = rnd(0, i < 200 ? 1600 : 4200),
      x = c.x + Math.cos(a) * d,
      y = c.y + Math.sin(a) * d;
    if (!dry(x, y, 220) || inWall(x, y, 200) || inRock(x, y, 130) || !clearSpot(x, y, 150) || state.ISL.biomeAt(x, y) === 'desert')
      continue;
    const z = groundZ(x, y);
    if (Math.abs(groundZ(x + 60, y) - z) + Math.abs(groundZ(x, y + 60) - z) > 7) continue;
    for (let k = 0; k < 4; k++) {
      const look = rnd(0, 6.283),
        v = view(x, y, look);
      if (v > most) ((most = v), (best = [x, y, look]));
    }
  }
  [t.x, t.y] = best;
  lookAt(t.x, t.y);
  // crates and bots keep out of the picture's foreground
  const by = (o: any) => hyp(o.x - t.x + Math.cos(best[2]) * 120, o.y - t.y + Math.sin(best[2]) * 120) > 620;
  state.shapes = state.shapes.filter(s => s.k === 3 || by(s));
  state.tanks = state.tanks.filter(by);
  t.z = surfZ(t.x, t.y, 0);
  HERO.look = best[2];
  // the front towards you, a little past the camera
  t.ha = best[2] + Math.PI - 0.98;
  t.ang = t.ha + 0.2;
  HERO.t = t;
  HERO.at = 0;
  if (old || state.spect !== t) state.spect = t;
  state.camYaw = best[2];
}
/** the garage was open: the new paint */
export const heroDress = () => HERO.t && dressTank(HERO.t, myLook());

/** the camera of the title screen. Says whether it was at work */
export function heroCam(dt: number): boolean {
  if (!heroOn()) return false;
  const t = HERO.t,
    R = rad(t);
  HERO.at += dt;
  const s = HERO.at,
    ease = 1 - Math.exp(-dt * 2.4);
  // it leans a little towards the mouse
  HERO.mx += ((mouse.x ? mouse.x / state.W - 0.5 : 0) - HERO.mx) * ease;
  HERO.my += ((mouse.y ? mouse.y / state.H - 0.5 : 0) - HERO.my) * ease;
  t.ang = t.ha + 0.24 + 0.2 * Math.sin(s * 0.31) + HERO.mx * 0.5;
  const yaw = HERO.look + 0.2 * Math.sin(s * 0.085) + HERO.mx * 0.09,
    // it arrives from further back
    d = R * (7 + 2.4 * Math.exp(-s * 0.7) + 0.35 * Math.sin(s * 0.13)),
    x = t.x - Math.cos(yaw) * d,
    y = t.y - Math.sin(yaw) * d,
    c = state.camera,
    up = R * (2.05 + 0.25 * Math.sin(s * 0.11) - HERO.my * 0.5);
  if (Math.abs(c.fov - 40) > 0.01) {
    c.fov = 40;
    c.updateProjectionMatrix();
  }
  c.position.set(x, Math.max(t.z + up, groundZ(x, y) + R * 0.7), y);
  c.lookAt(t.x, t.z + R * 1.25, t.y);
  state.camYaw = yaw;
  cam.x = t.x;
  cam.y = t.y;
  clearTick(t, false, null, dt);
  roomLight(false, t.x, t.z, t.y);
  camR.set(-Math.sin(yaw), 0, Math.cos(yaw));
  return true;
}
