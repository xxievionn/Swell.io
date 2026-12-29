import {armBlocked, armFloor, armFor, armLift, armLook, armMax, armOn} from './arm';
import {clearTick} from './clear';
import {galaCam} from './gala';
import {heroCam} from './hero';
import {cutTick, steady} from './cut';
import {friends} from '../net/core';
import {DEATH, adrift, deadCut, dying, scrapping, watched} from '../game/death';
import * as THREE from 'three';
import {$, freeMouse} from '../core/dom';
import {BL, BS, hyp} from '../core/math';
import {saveSet, set} from '../core/settings';
import {cam, state} from '../core/state';
import {RO} from '../core/royale';
import {CL} from '../data/guns';
import {aimRange, lifeMul, moveSpd, rad, shotSpd, sprinting, viewOf} from '../data/stats';
import {logEv} from '../dev/log';
import {alive} from '../dev/panel';
import {TEL} from '../dev/telemetry';
import {aimPlane, hitV, ray} from '../input/aim';
import {sightAt} from '../input/sight';
import {camLead, coarse, mouse, sticks} from '../input/devices';
import {camR} from './engine';
import {clearFade, tpsFade} from './ghosts';
import {roomLight, wrapA} from './light';
import {SH3, bodyZ, pullOf} from '../sim/ballistics';
import {lobs, tiltTo, trueAim} from '../sim/barrel';
import {hud} from '../ui/hud';
import {tvChannel, tvReady} from '../ui/tv';
import {hidden} from '../world/cover';
import {DAY} from '../world/daytime';
import {near} from '../world/grid';
import {FORT} from '../core/math';
import {HF, ZON, deckTop, groundZ, roofOver, surfZ, topZ} from '../world/height';
import {hillBetween, topOfLand} from '../world/land';
import {segD} from '../world/ravines';
import {wallNear} from '../world/walls';
import {FACE, lotAt, roomAt, towerAt} from '../world/towns';
import {liftAt} from '../world/lifts';

/** how high the ground is where the view from above looks */
let camZ = 0;
export function updateCam(dt) {
  const f =
    state.P && (!state.P.dead || DEATH.P === state.P)
      ? state.P.dead
        ? watched()
        : state.P
      : state.spect && !state.spect.dead
        ? state.spect
        : (state.spect = state.tanks.find(t => t.bot));
  if (!f) return;
  if (galaCam(dt)) return sunOver(cam.x, f.z || 0, cam.y);
  if (heroCam(dt)) return sunOver(cam.x, f.z || 0, cam.y);
  // you are out, and the camera goes to somebody else: a cut, not a flight across the island
  if (TP.who !== f) {
    if (state.P?.dead && TP.who) {
      state.camYaw = f.ha ?? f.ang;
      TP.ready = false;
      TP.pitch = null;
      cam.x = f.x;
      cam.y = f.y;
      // (in the scene of your end the tape jumps; afterwards you change channel)
      if (dying() || !tvReady()) deadCut();
      else tvChannel();
    }
    TP.who = f;
  }
  if (set.tps) {
    tpsCam(f, dt);
    return;
  }
  clearTick(f, false, null, dt);
  if (state.camera.fov !== 46) {
    state.camera.fov = 46;
    state.camera.updateProjectionMatrix();
  }
  // critically damped spring toward the aim heading
  // ignore small aim wobble (dead zone), follow backward shots only partly, cap turn speed
  // follow where the hull is driving; a small dead zone stops jitter, and the turn speed is capped
  let d = 0;
  if (!set.rot) d = wrapA(-Math.PI / 2 - state.camYaw);
  else {
    const a = wrapA((f.ha ?? f.ang) - state.camYaw),
      ad = Math.abs(a),
      dz = 0.08;
    d = ad < dz ? 0 : Math.sign(a) * (ad - dz);
  }
  const w = 2.7;
  state.camVel += (w * w * d - 2 * w * state.camVel) * dt;
  state.camVel = Math.max(-2.2, Math.min(2.2, state.camVel));
  state.camYaw += state.camVel * dt;
  const view = viewOf(f),
    wide = Math.max(0.85, Math.min(1.25, 1.9 / (state.W / state.H))),
    dist = 1080 * view * wide,
    pitch = set.rot ? 0.98 : 1.08,
    ahead = set.rot ? 55 * view : 0;
  // look a little ahead: toward the aim while you aim, toward travel while you drive; eased so it never jolts
  let lx = 0,
    ly = 0;
  if (!set.rot && f === state.P) {
    const aiming = (sticks.R && state.aimWant != null) || (mouse.on && !coarse);
    if (aiming) {
      lx = Math.cos(f.ang) * 150 * view;
      ly = Math.sin(f.ang) * 150 * view;
    }
    lx += Math.max(-90, Math.min(90, f.vx * 0.18)) * view;
    ly += Math.max(-90, Math.min(90, f.vy * 0.18)) * view;
  }
  const lk = 1 - Math.exp(-dt * 2.2);
  camLead.x += (lx - camLead.x) * lk;
  camLead.y += (ly - camLead.y) * lk;
  const tx = f.x + Math.cos(state.camYaw) * ahead + camLead.x,
    ty = f.y + Math.sin(state.camYaw) * ahead + camLead.y,
    k = 1 - Math.exp(-dt * 9);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  camZ += (groundZ(cam.x, cam.y) - camZ) * k;
  state.camera.position.set(
    cam.x - Math.cos(state.camYaw) * dist * Math.cos(pitch),
    camZ + dist * Math.sin(pitch),
    cam.y - Math.sin(state.camYaw) * dist * Math.cos(pitch),
  );
  state.camera.lookAt(cam.x, camZ, cam.y);
  {
    const sh = shakeOffset(dt, 10 * view);
    if (sh) {
      state.camera.position.x += sh.x;
      state.camera.position.z += sh.z;
    }
  }
  camR.set(-Math.sin(state.camYaw), 0, Math.cos(state.camYaw));
  // sun and moon swing across the sky with the clock
  sunOver(cam.x, camZ, cam.y);
}
/** which way the sun stands, for the sky. The light itself turns in small steps */
export const SUN = new THREE.Vector3(0, 1, 0);
const sunX = new THREE.Vector3(),
  sunY = new THREE.Vector3(),
  sunAt = new THREE.Vector3();
/** the sun and the piece of land its shadows are drawn for. That piece moves along by whole dots of the shadow picture, so the edge of a
 *  shadow falls on the same dots while you drive: otherwise every edge crawls. (Microsoft, Common Techniques to Improve Shadow Depth Maps) */
function sunOver(x: number, h: number, y: number) {
  const dir = (sa: number) => SUN.set(-Math.cos(sa) * 900, 300 + Math.abs(Math.sin(sa)) * 900, 350 * Math.sin(sa) + 200),
    s = state.sun,
    dot = 3000 / s.shadow.mapSize.x;
  // about two steps a second
  dir(Math.round((DAY.p * 6.283) / 0.0075) * 0.0075);
  // the same axes the shadow camera looks along
  sunX.set(0, 1, 0).cross(SUN).normalize();
  sunY.copy(SUN).cross(sunX).normalize();
  sunAt.set(x, h, y);
  const a = sunAt.dot(sunX),
    b = sunAt.dot(sunY);
  sunAt.addScaledVector(sunX, Math.round(a / dot) * dot - a).addScaledVector(sunY, Math.round(b / dot) * dot - b);
  s.target.position.copy(sunAt);
  s.position.copy(sunAt).add(SUN);
  dir(DAY.p * 6.283).normalize();
}
// ---------- third-person chase camera ----------
// Look input turns the camera at once (no lag on the player's intent); only the position eases.
// While you drive forward and leave the camera alone, it swings back behind the hull.
// When a wall, bunker or big rock sits between camera and tank, the camera rises over it.
export const TP: any = {h: 0, dist: 0, lastLook: -9, ready: false, occ: 0, fov: 62, zoom: 1, wheel: 1, spd: 0};
// trauma-style shake: hits add trauma (0..1), it decays, shake = trauma squared, smooth noise so it never jumps
export const SHK = {t: 0};
export function addTrauma(x) {
  if (set.shake) SHK.t = Math.min(1, SHK.t + x);
}
export function shakeOffset(dt, scale) {
  SHK.t = Math.max(0, SHK.t - dt * 1.5);
  const k = SHK.t * SHK.t;
  if (k < 1e-4) return null;
  const tt = performance.now() / 1000;
  const n = (a, b, c) => Math.sin(tt * a + b) * 0.6 + Math.sin(tt * a * 1.73 + c) * 0.4;
  return {
    x: n(23, 1.3, 4.1) * k * scale,
    y: n(29, 2.2, 0.7) * k * scale * 0.7,
    z: n(19, 5.1, 2.9) * k * scale,
    r: n(17, 3.3, 1.1) * k * 0.02,
  };
}
export function tpsOcclusion(f, fx, fy, dist, camH) {
  let need = 0;
  for (let i = 1; i <= 7; i++) {
    const t = i / 8,
      px = f.x - fx * dist * t,
      py = f.y - fy * dist * t,
      lineH = 24 + (camH - 24) * t;
    let top = 0;
    wallNear(px, py, 14, (r, w) => {
      top = Math.max(top, w.h);
    });
    if (top > lineH - 10) need = Math.max(need, 24 + (top + 40 - 24) / t);
  }
  return need;
}
/** the tilt that points the crosshair at the ground where your gun reaches */
const level = (f: any) => Math.atan((rad(f) * 1.5 + 34) / (rad(f) * 6.5 + 150 + aimRange(f))) + 0.03;
/** the shortest arm of the camera indoors, with camPush */
const ARM_IN = 25;
export function tpsCam(f, dt) {
  // over-the-shoulder camera, like a third-person shooter: low and close behind the tank, offset to the right,
  // crosshair fixed at screen center; swipe/mouse turns it (yaw) and tilts it (pitch) with no lag on input
  const view = viewOf(f),
    isMe = f === state.P,
    // destroyed: the camera draws back from the wreck and circles it slowly
    far = isMe ? adrift() : 0,
    Rt = rad(f);
  const spN = Math.min(1, hyp(f.vx, f.vy) / Math.max(1, moveSpd(f)));
  TP.spd += (spN - TP.spd) * (1 - Math.exp(-dt * 2.5));
  const zoomT = isMe && !f.dead && ((!coarse && mouse.rDown && state.locked) || TP.zoomTouch || TP.zoomPad) ? 0.55 : 1;
  TP.zoom += (zoomT - TP.zoom) * (1 - Math.exp(-dt * 10));
  // sprint: ease a ~6° FOV widening and a slight pull-back in and out (the classic Halo/CoD sprint kick, kept small)
  {
    const want = set.sprintFx !== false && !f.drop && sprinting(state.P) && hyp(state.P.vx, state.P.vy) > moveSpd(state.P) * 0.55 ? 1 : 0;
    TP.spr = (TP.spr || 0) + (want - (TP.spr || 0)) * (1 - Math.exp(-dt * (want ? 5 : 3.5)));
  }
  const fovT = (set.fov + 6 * TP.spd + 6 * (TP.spr || 0)) * TP.zoom;
  if (Math.abs(state.camera.fov - fovT) > 0.05) {
    state.camera.fov += (fovT - state.camera.fov) * (1 - Math.exp(-dt * 6));
    state.camera.updateProjectionMatrix();
  }
  // default tilt puts the crosshair's ground point at your gun's range, so the crosshair matches where shots fly
  if (TP.pitch == null) {
    TP.pitch = level(f);
  }
  // dropping in: from further back, and you can look anywhere, straight down and up too. In the last 40 m that goes back to what it is on
  // the ground. Whoever never touched the camera gets the usual view
  TP.air = (TP.air || 0) + ((f.drop ? 1 : 0) - (TP.air || 0)) * (TP.ready ? 1 - Math.exp(-dt * 2) : 1);
  if (isMe && f.drop) {
    if (RO.up < 380 && TP.lastLook < 0) TP.pitch += (level(f) - TP.pitch) * (1 - Math.exp(-dt * 0.7));
    tpsPitch(0, false);
  }
  if (far) {
    state.camYaw = wrapA(state.camYaw + (scrapping() ? 0.09 : 0.05) * far * dt);
    TP.pitch += (0.34 - TP.pitch) * (1 - Math.exp(-dt * 0.9));
  } else if (!isMe) {
    state.camYaw = wrapA(state.camYaw + wrapA((f.ha ?? f.ang) - state.camYaw) * (1 - Math.exp(-dt * 2)));
  } else if (!f.drop && state.now - TP.lastLook > 1.6 && !(mouse.on && state.locked)) {
    // auto-recenter behind the hull, only while moving roughly forward relative to the camera
    const sp = hyp(f.vx, f.vy),
      mv = hyp(f.ix, f.iy);
    if (sp > 60 && mv > 0.3) {
      const rel = Math.abs(wrapA(Math.atan2(f.iy, f.ix) - state.camYaw));
      if (rel < 0.7) {
        let d = wrapA((f.ha ?? f.ang) - state.camYaw);
        // (a hull that goes backwards points the other way: following that would turn you round and round)
        if (Math.abs(d) > Math.PI / 2) d = wrapA(d + Math.PI);
        const k = Math.min(0.75 * dt, Math.abs(d) * (1 - Math.exp(-dt * 1.4)));
        state.camYaw = wrapA(state.camYaw + Math.sign(d) * k);
      }
    }
  }
  // looking up: the arm stays just above level and only the view tilts, so the tank stays on screen
  // (dropping in there is room below you, so there it goes all the way round)
  const bp = Math.max(0.03 - 1.5 * freeLook(f), TP.pitch);
  const fx = Math.cos(state.camYaw),
    fy = Math.sin(state.camYaw),
    rx = -fy,
    ry = fx,
    cp = Math.cos(bp),
    spn = Math.sin(bp);
  TP.side = (TP.side ?? (set.leftSh ? -1 : 1)) + ((set.leftSh ? -1 : 1) - (TP.side ?? 1)) * (1 - Math.exp(-dt * 7));
  const boom = (1 + 0.12 * TP.spd + 0.08 * (TP.spr || 0) + 0.8 * TP.air + 0.45 * far) * TP.wheel,
    D0 = (Rt * 6.5 + 150) * boom,
    shoulder = (Rt * 2 + 12) * TP.side * (1 - 0.95 * far),
    pivY0 = Rt * 1.5 + 14;
  TP.zs = TP.ready && TP.zs != null ? TP.zs + ((f.z || 0) - TP.zs) * (1 - Math.exp(-dt * 9)) : f.z || 0;
  const pivY = pivY0 + TP.zs;
  // spring arm: if a wall or building sits between tank and camera, the arm shortens (fast in, slow out)
  // low walls: the camera rises over them; tall buildings: the arm shortens (never into the tank)
  let D = D0,
    lift = 0;
  big.length = 0;
  if (FORT) for (const q of state.shapes) if (q.k === 3 && !q.dead && Math.abs(q.x - f.x) < 700 && Math.abs(q.y - f.y) < 700) big.push(q);
  const hull = TP.zs + Rt * 0.8;
  // the ground behind you is higher: the camera goes up far enough to look over it
  if (!HF.flat)
    for (let i = 1; i <= 6; i++) {
      const t = i / 6,
        top = Math.max(
          topOfLand(f.x - fx * cp * D0 * t + rx * shoulder * t, f.y - fy * cp * D0 * t + ry * shoulder * t),
          topOfLand(f.x - fx * cp * D0 * t, f.y - fy * cp * D0 * t),
        );
      lift = Math.max(lift, Math.min(420, pivY + (top + 30 * t - pivY) / t - (pivY + spn * D0)));
      // and over its edge down to your hull, when you go down the other side
      lift = Math.max(lift, Math.min(420, hull + (top + 8 - hull) / t - (pivY + spn * D0)));
    }
  // (steady: the arm stays as it is, and what stands in the way steps aside, see cut.ts)
  const still = steady();
  for (let i = 1; i <= 8 && !still; i++) {
    const t = i / 8,
      px = f.x - fx * cp * D0 * t + rx * shoulder * t,
      py = f.y - fy * cp * D0 * t + ry * shoulder * t,
      lineH = pivY + spn * D0 * t;
    let top = 0;
    wallNear(px, py, 22, (r, w) => {
      top = Math.max(top, w.h);
    });
    if (ZON) top = Math.max(top, deckTop(px, py, 22, f.z || 0));
    // the big round drops stand where people fight: look over them
    for (const q of big) if (Math.abs(q.x - px) < 105 && hyp(q.x - px, q.y - py) < 105) top = Math.max(top, (q.zc || 0) + 88);
    // line from the tank's top to the camera must clear the wall: the closer the wall is to the tank, the higher the camera goes
    if (top > lineH - 35) {
      let need = pivY + (top + 22 - pivY) / Math.max(0.12, t);
      if ((f.z || 0) > 4) {
        const m = TP.zs + Rt * 0.8;
        need = Math.max(need, m + (top + 8 - m) / Math.max(0.2, t));
      }
      const lf = need - (pivY + spn * D0);
      if (top - TP.zs <= 100 && (set.camClose === false || lf <= 170)) {
        lift = Math.max(lift, Math.min(520, lf));
      } else if (set.camClose === false) {
        D = Math.max(Rt * 4.5, D0 * (t - 0.12));
        break;
      } else {
        // tall wall or ramp behind you: find exactly where it starts and tuck the camera in front of it, right over the turret if need be
        let e = 0;
        for (; e < D0 * t; e += 8) {
          const qx = f.x - fx * cp * e,
            qy = f.y - fy * cp * e;
          let tp = 0;
          wallNear(qx, qy, 10, (r, w) => {
            tp = Math.max(tp, w.h);
          });
          if (ZON) tp = Math.max(tp, deckTop(qx, qy, 10, f.z || 0));
          if (tp > pivY + spn * e - 6) break;
        }
        D = Math.max(Rt * 0.7, e - 14);
        break;
      }
    }
  }
  // (camPush) indoors the camera stays inside, as far as there is room for it: the arm ends at the wall behind you, unless that is an open door,
  // and it leans to the side that is free. (Before: no closer than ARM, looking in from outside)
  const room = (TP.room = still ? roomAt(f.x, f.y, f.z || 0) : null);
  let lean = shoulder;
  if (room && armOn()) {
    const l = room.l,
      dx = f.x - l.x,
      dy = f.y - l.y,
      u = dx * l.c + dy * l.s,
      v = dy * l.c - dx * l.s,
      // how far to the wall in a direction on the map, and which side of the room that is
      reach = (u: number, v: number, ax: number, ay: number): [number, number] => {
        const au = ax * l.c + ay * l.s,
          av = ay * l.c - ax * l.s,
          a = au ? ((au > 0 ? room.hu : -room.hu) - u) / au : 1e9,
          b = av ? ((av > 0 ? room.hv : -room.hv) - v) / av : 1e9;
        return a < b ? [a, au > 0 ? 0 : 2] : [b, av > 0 ? 1 : 3];
      },
      s = Math.sign(shoulder) || 1,
      free = reach(u, v, rx * s, ry * s)[0] - 14,
      other = reach(u, v, -rx * s, -ry * s)[0] - 14;
    lean =
      free > Math.abs(shoulder) - 4 || free > other
        ? s * Math.min(Math.abs(shoulder), Math.max(0, free))
        : -s * Math.min(Math.abs(shoulder), other);
    const u1 = u + (rx * l.c + ry * l.s) * lean,
      v1 = v + (ry * l.c - rx * l.s) * lean,
      [far, k] = reach(u1, v1, -fx, -fy),
      [p, q] = FACE[k],
      // where the arm meets that wall, from the middle of it
      m = -q * (u1 - (fx * l.c + fy * l.s) * far) + p * (v1 - (fy * l.c - fx * l.s) * far);
    if (!((f.z || 0) < 30 && Math.abs(m) < room.doors[k][0] - 24)) D = Math.min(D0, Math.max(ARM_IN, (far - 17) / cp));
  }
  // (camPush) outdoors: the arm ends in front of a building (arm.ts)
  const near = still && armLook(f.x, f.y, D0 + 90, TP.duck > 0.3, TP.zs),
    built = near && !room && armOn(),
    // how high the arm starts and how steeply it rises
    dk = TP.duck > 0.01 ? TP.duck : 0,
    ah = pivY + Math.min(0, (TP.roof ?? pivY) - pivY) * dk,
    au = (spn / cp) * (1 - dk);
  if (built) {
    let a = armFor(f, state.camYaw, shoulder, D0 * cp, ah, au, TP.zs);
    // the nearer it has to come, the less it stands to the side: or only your gun would be left in the picture
    const side = Math.max(0.3, (1.6 * a.far) / (D0 * cp));
    if (side < 1) a = armFor(f, state.camYaw, shoulder * side, D0 * cp, ah, au, TP.zs);
    D = Math.max(Rt * 0.1, a.far / cp);
    lean = a.lean;
  }
  // the ramp you come down is ground too: the camera stays above it, as above a hill
  // (Only the one you are on yourself: any other fades out)
  if (near && D > 60 && (armOn() || (!room && TP.zs > groundZ(f.x, f.y) + 5)))
    lift = Math.max(lift, armFloor(f.x + rx * lean, f.y + ry * lean, -fx, -fy, D * cp, TP.zs + Rt * 0.8, ah + au * D * cp, TP.zs));
  TP.lean = TP.ready && TP.lean != null ? TP.lean + (lean - TP.lean) * (1 - Math.exp(-dt * 7)) : lean;
  if (!TP.ready) {
    TP.fl0 = false;
    TP.dist = D;
    TP.lift = lift;
    cam.x = f.x;
    cam.y = f.y;
    TP.ready = true;
  }
  // back out only once there has been room for a moment, so that it doesn't go in and out between things
  TP.wait = built && D < TP.dist + 2 ? 0.35 : Math.max(0, (TP.wait || 0) - dt);
  TP.dist += (D - TP.dist) * (1 - Math.exp(-dt * (D < TP.dist ? (room ? 7 : 20) : TP.wait > 0 ? 0 : built ? 2.2 : 3)));
  {
    const l0 = TP.lift || 0;
    TP.lift =
      l0 + Math.min(set.camClose === false ? 1e9 : 900 * dt, (lift - l0) * (1 - Math.exp(-dt * (lift > l0 ? (built ? 16 : 9) : 2.5))));
  }
  // the pivot follows the tank with a short spring so bumps don't shake the view
  const k = 1 - Math.exp(-dt * 14);
  cam.x += (f.x - cam.x) * k;
  cam.y += (f.y - cam.y) * k;
  const off = still ? TP.lean : shoulder * Math.min(1, TP.dist / D0);
  // (a corner that comes between you at once: the camera moves in fast rather than jumping, and what is in the way is left out until then)
  const late = built && armMax(cam.x + rx * off, cam.y + ry * off, state.camYaw, TP.dist * cp, ah, au, TP.zs) < TP.dist * cp - 3;
  const cx = cam.x - fx * cp * TP.dist + rx * off,
    cz = cam.y - fy * cp * TP.dist + ry * off;
  let cy = pivY + spn * TP.dist + TP.lift + (set.camClose === false ? 0 : Math.max(0, 1 - TP.dist / (Rt * 4.5)) * Rt * 1.9);
  // with little room to the side the tank is in the middle of the picture: look over it, so that it doesn't hide what you aim at
  if (built) {
    TP.over = (TP.over || 0) + (armLift(cx, cz, cy, TP.zs) - cy - (TP.over || 0)) * (1 - Math.exp(-dt * 10));
    cy += TP.over + Math.max(0, 1 - Math.abs(off / shoulder)) * Rt * 0.25;
  } else TP.over = 0;
  // floor under the camera: look a little past it in every direction so it starts rising before it reaches a ramp or roof edge, instead of popping up
  let cyMin = 18;
  if (ZON && !still) {
    const tight = TP.dist < D0 * 0.6;
    let ft = tight ? surfZ(cx, cz, TP.zs + 45) : topZ(cx, cz);
    const near0 = ft;
    if (!tight) for (const [ax, ay] of FLOOR_D) ft = Math.max(ft, topZ(cx + ax * 70, cz + ay * 70));
    TP.fl = TP.fl == null || !TP.fl0 ? ft : TP.fl + (ft - TP.fl) * (1 - Math.exp(-dt * (ft > TP.fl ? 13 : 4)));
    TP.fl0 = true;
    cyMin = Math.max(18 + TP.fl, near0 + 5);
  } else if (!HF.flat) cyMin = topOfLand(cx, cz) + 16;
  // on the way down the ramp behind you is higher than you are. (Not in a lift: the floors go by)
  const shaft = room && liftAt(f.x, f.y);
  if (room) {
    const up = armOn() && roomAt(cx, cz, 0) && !shaft ? Math.max(0, surfZ(cx, cz, TP.zs + 150) - TP.zs) : 0;
    TP.step = (TP.step || 0) + (up - (TP.step || 0)) * (1 - Math.exp(-dt * (up > (TP.step || 0) ? 10 : 4)));
    cyMin = Math.max(cyMin, TP.zs + TP.step + 24);
  } else TP.step = 0;
  // under a walkway the camera ducks below it with you, instead of ending up inside it or looking at its top
  if (FORT) {
    let roof = 0;
    // steady: only when the tank itself is under it, and gently
    if (still) roof = armOn() ? roofOver(f.x, f.y, f.z || 0, 10) : 0;
    else for (let i = 0; i <= 6 && !roof; i++) roof = roofOver(f.x + ((cx - f.x) * i) / 6, f.y + ((cz - f.y) * i) / 6, f.z || 0, 34);
    TP.duck = (TP.duck || 0) + ((roof ? 1 : 0) - (TP.duck || 0)) * (1 - Math.exp(-dt * (still ? 3.5 : roof ? 12 : 5)));
    if (roof) TP.roof = roof - 26;
    if (TP.duck > 0.01) cy += (Math.min(cy, TP.roof ?? cy) - cy) * TP.duck;
  }
  state.camera.position.set(cx, Math.max(cyMin, cy), cz);
  // when lifted over a wall, tilt down by the same amount so the tank stays where it was on screen
  const lp = Math.min(STEEP, TP.pitch + Math.atan2(TP.lift, TP.dist + 1)),
    lc = Math.cos(lp),
    ls = Math.sin(lp);
  state.camera.lookAt(cx + fx * lc * 100, Math.max(cyMin, cy) - ls * 100, cz + fy * lc * 100);
  tpsFade(f, dt);
  roomLight(!!room, f.x - fx * 60 + rx * 40, TP.zs, f.y - fy * 60 + ry * 40);
  if (far && scrapping()) state.camera.rotateZ(-0.09 * far);
  const c = state.camera.position;
  if (still && !armOn()) {
    // whatever is in the way goes, as a whole
    clearTick(f, true, towerAt(f.x, f.y) ? lotAt(f.x, f.y) : (room?.l ?? null), dt);
    cutTick(f, false, false, 1e9, dt);
  } else {
    clearTick(f, false, null, dt);
    // under something: leave out what is beside you, but not what you are under
    cutTick(
      f,
      !still || late || (near && armBlocked(c.x, c.z, c.y, f.x, f.y, TP.zs + Rt * 0.9, TP.zs)),
      big.some(q => segD(q.x, q.y, f.x, f.y, c.x, c.z)[0] < 105),
      TP.duck > 0.3 && !room ? (TP.roof ?? 1e9) + 12 : 1e9,
      dt,
    );
  }
  const sh = shakeOffset(dt, 7 * view);
  if (sh) {
    state.camera.position.x += sh.x * rx;
    state.camera.position.y += sh.y;
    state.camera.position.z += sh.x * ry;
    state.camera.rotateZ(sh.r);
  }
  camR.set(-Math.sin(state.camYaw), 0, Math.cos(state.camYaw));
  sunOver(cam.x, TP.zs, cam.y);
}
// where the center crosshair points on the battlefield; the turret aims there (so the shoulder offset never skews aim)
export const aimNdc = new THREE.Vector2(0, 0);
export const big: any[] = [];
const FLOOR_D = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.7, 0.7],
  [-0.7, 0.7],
  [0.7, -0.7],
  [-0.7, -0.7],
];
export const TILT_U = new THREE.Vector3(0, 1, 0),
  TILT_N = new THREE.Vector3();
/** where a line of sight meets the land or the water, up to `far` away. Puts it into hitV */
export function landHit(o: THREE.Vector3, d: THREE.Vector3, far: number): boolean {
  const flat = hyp(d.x, d.z) || 1e-6,
    over = (s: number) => o.y + d.y * s - topOfLand(o.x + d.x * s, o.z + d.z * s);
  let a = 0;
  for (let s = 0; s * flat < far;) {
    const h = over(s);
    if (h <= 0) {
      // somewhere between the last two looks
      let b = s;
      for (let i = 0; i < 8; i++) {
        const m = (a + b) / 2;
        if (over(m) > 0) a = m;
        else b = m;
      }
      hitV.copy(d).multiplyScalar(b).add(o);
      return true;
    }
    a = s;
    // no hill is steeper than one in two: high above the ground it can look further ahead
    s += Math.max(12, h * 0.8);
  }
  return false;
}
export function tpsAimAngle(t) {
  // aim converges on what the crosshair lines up with: the nearest tank, soldier or crate along the center line,
  // otherwise a far point on that line, so shots stay on the crosshair at every range despite the shoulder offset
  const rng = aimRange(t);
  aimPlane.constant = -(18 + (t.z || 0));
  const ox = state.camera.position.x,
    oz = state.camera.position.z,
    fx = Math.cos(state.camYaw),
    fy = Math.sin(state.camYaw),
    startS = TP.dist * 0.9;
  let best = null,
    bs = 1e9;
  // screen-space: a target counts only if it sits under the crosshair on screen and ahead of the tank
  // (a crate beside your hull can line up with the camera from above, but it is far below the crosshair)
  const fl = state.H / 2 / Math.tan((state.camera.fov * Math.PI) / 360),
    R0 = rad(t),
    tfx = Math.cos(state.camYaw),
    tfy = Math.sin(state.camYaw),
    V = (tpsAimAngle as any).v || ((tpsAimAngle as any).v = new THREE.Vector3());
  const test = o => {
    if (o === t || o.dead) return;
    const dx = o.x - ox,
      dz = o.y - oz,
      sAl = dx * fx + dz * fy;
    if (sAl < startS || sAl > startS + rng * 1.15) return;
    const r = o.sh ? o.r : o.sol ? o.r * 1.4 : rad(o);
    if ((o.x - t.x) * tfx + (o.y - t.y) * tfy < R0 + r * 0.4) return;
    const z = (o.sh ? o.zc || 0 : o.sol ? topZ(o.x, o.y) : o.z || 0) + (o.sh ? r * 0.7 : o.sol ? r * 1.2 : r * 0.9);
    V.set(o.x, z, o.y).project(state.camera);
    if (V.z > 1) return;
    const sx = ((V.x + 1) / 2) * state.W,
      sy = ((1 - V.y) / 2) * state.H,
      sr = (r * 1.05 * fl) / Math.max(40, sAl) + 10;
    if (hyp(sx - state.W / 2, sy - state.H / 2) < sr && sAl < bs && !hillBetween(ox, oz, state.camera.position.y, o.x, o.y, z + r * 0.5)) {
      bs = sAl;
      best = o;
    }
  };
  for (const o of state.tanks) if (!hidden(o, t)) test(o);
  for (const q of state.sold) if (!q.side || !friends(q, t)) test(q);
  near(ox + fx * (startS + rng * 0.55), oz + fy * (startS + rng * 0.55), rng * 0.65, test);
  let x,
    y,
    qy = null;
  ray.setFromCamera(aimNdc, state.camera);
  const rd = ray.ray.direction,
    ro = ray.ray.origin,
    fw3 = rd.x * fx + rd.z * fy,
    s3 = SH3(),
    g0 = CL[t.cls].g[0],
    sharp = s3 && trueAim() && !g0.swing;
  // ranging: leading a moving enemy puts the crosshair on empty ground beside it, and the shell used to be arced to wherever
  // that ray met the ground, sailing over the enemy. The arc now takes its DISTANCE from the enemy you're leading.
  // Left/right is never touched: that stays exactly where the crosshair points.
  // It is the distance to where that enemy will be when the shell gets there, so tanks driving away or at you work too.
  let rg = null,
    rs = 0,
    rl = 1e9;
  if (sharp && fw3 > 1e-3) {
    // only how far away it is has to be found: the rest is the crosshair
    const h0 = BS * g0.s * shotSpd(t),
      s = set.assist && best ? bs : sightAt(t, ro, rd, TP.dist + rng, h0);
    x = ox + (rd.x / fw3) * s;
    y = oz + (rd.z / fw3) * s;
    qy = ro.y + (rd.y / fw3) * s;
    if (set.assist && best) [x, y, qy] = [best.x, best.y, bodyZ(best)[0]];
  } else if (s3 && !set.assist && set.ranging !== false && fw3 > 1e-3) {
    const h0 = BS * CL[t.cls].g[0].s * shotSpd(t);
    const future = (o, sAl) => {
      const vx = o.vx || 0,
        vy = o.vy || 0;
      let T = 0;
      for (let i = 0; i < 3; i++) T = Math.min(2, hyp(o.x + vx * T - t.x, o.y + vy * T - t.y) / h0);
      return Math.max(startS, sAl + (vx * fx + vy * fy) * T);
    };
    if (best && !best.sh) {
      rg = best;
      rs = future(best, bs);
    } else {
      const rt = o => {
        if (o === t || o.dead) return;
        const dx = o.x - ox,
          dz = o.y - oz,
          sAl = dx * fx + dz * fy;
        if (sAl < startS || sAl > startS + rng * 1.15 || (best && sAl > bs)) return;
        const lat = -dx * fy + dz * fx,
          al = Math.abs(lat),
          r = o.sol ? o.r : rad(o),
          vl = -(o.vx || 0) * fy + (o.vy || 0) * fx,
          lead = (vl * hyp(o.x - t.x, o.y - t.y)) / h0;
        // crosshair ahead of its movement: allow the full lead distance; otherwise only a near miss counts (crates under the crosshair win unless you're clearly leading)
        const ahead = lat * lead < 0;
        if (al > (ahead ? Math.abs(lead) * 1.35 : 0) + r + (best ? 0 : 30) || (best && !(ahead && Math.abs(lead) > r))) return;
        const [c, hh] = bodyZ(o),
          qh = ro.y + rd.y * (sAl / fw3);
        if (Math.abs(qh - c) > hh + 45) return;
        if (al < rl && !hillBetween(ox, oz, ro.y, o.x, o.y, c + hh)) {
          rl = al;
          rg = o;
          rs = future(o, sAl);
        }
      };
      for (const o of state.tanks) if (!hidden(o, t)) rt(o);
      for (const q of state.sold) if (!q.side || !friends(q, t)) rt(q);
    }
  }
  // aim assist on: converge on the target's centre; off (skill aim): exactly where the crosshair ray meets that depth
  if (sharp && x != null) {
    // (found above)
  } else if (rg) {
    const [c, hh] = bodyZ(rg);
    x = ox + fx * rs;
    y = oz + fy * rs;
    qy = Math.max(c - hh * 0.5, Math.min(c + hh * 0.5, ro.y + rd.y * (rs / fw3)));
  } else if (best) {
    if (set.assist) {
      x = best.x;
      y = best.y;
      qy = bodyZ(best)[0];
    } else {
      x = ox + fx * bs;
      y = oz + fy * bs;
      if (fw3 > 1e-3) qy = ro.y + rd.y * (bs / fw3);
    }
  } else {
    if (s3) aimPlane.constant = -(t.z || 0);
    if (s3 && !HF.flat ? landHit(ro, rd, startS + rng * 1.4) : ray.ray.intersectPlane(aimPlane, hitV)) {
      const dd = hyp(hitV.x - t.x, hitV.z - t.y),
        fw = (hitV.x - t.x) * Math.cos(state.camYaw) + (hitV.z - t.y) * Math.sin(state.camYaw);
      if (fw > 0 && dd < rng * 1.05) {
        x = hitV.x;
        y = hitV.z;
        qy = hitV.y;
      }
    }
  }
  if (x == null) {
    x = ox + fx * (startS + rng);
    y = oz + fy * (startS + rng);
    if (fw3 > 1e-3) qy = ro.y + rd.y * ((startS + rng) / fw3);
  }
  if (sharp && qy != null && !lobs(g0)) {
    const v = BS * g0.s * shotSpd(t);
    t.aimP = tiltTo(t, hyp(x - t.x, y - t.y), qy, v, pullOf(g0, v, BL * g0.life * lifeMul(t)));
  } else t.aimP = s3 && qy != null ? Math.atan2(qy - ((t.z || 0) + R0 * 0.95), Math.max(40, hyp(x - t.x, y - t.y))) : null;
  t.aimQ = s3 && qy != null ? {x, y, z: qy} : null;
  t.aimQT = state.now;
  TP.ax = x;
  TP.ay = y;
  TP.tgt = best;
  return Math.atan2(y - t.y, x - t.x);
}
/** as good as straight down. (Exactly straight down there is no telling which way is up in the picture) */
const STEEP = 1.55;
/** 1: you are dropping in and can look anywhere. 0: on the ground, the usual range. In between on the last metres */
const freeLook = (f: any) => (f?.drop && f === state.P ? Math.max(0, Math.min(1, (RO.up - 90) / 310)) : 0);
export function tpsPitch(d, byYou = true) {
  if (set.invY) d = -d;
  const k = freeLook(state.P),
    lo = set.aimUp ? (SH3() ? -0.55 : -0.2) : 0.02,
    hi = 0.75;
  TP.pitch = Math.max(lo + (-1.35 - lo) * k, Math.min(hi + (STEEP - hi) * k, (TP.pitch ?? 0.22) + d));
  if (byYou) TP.lastLook = state.now;
}
export function setTps(on) {
  set.tps = !!on;
  $('sTps').checked = set.tps;
  TP.ready = false;
  TP.pitch = null;
  saveSet();
  logEv('tps', +set.tps);
  if (TEL.cur) TEL.cur.settings.tps = set.tps;
  if (set.tps) {
    if (alive()) state.camYaw = wrapA(state.P.ha ?? state.P.ang);
  } else {
    state.camYaw = -Math.PI / 2;
    state.camVel = 0;
    clearFade();
    freeMouse();
  }
  hud();
}
