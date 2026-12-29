import {softTick} from './soft';
import {bladeEnd, bladeStart, blow, drawSaw, drawSlash, drawWheel, fuseCol} from './blades';
import {ARCS} from './init';
import {styleOn} from '../core/artStyle';
import {glow} from './style';
import {skyTick} from './sky';
import {cuts, steady} from './cut';
import {wreckTick} from './wrecks';
import {lifeTick} from './life';
import {blast, dustOf, puffTick} from './puffs';
import {fineNow} from './fine';
import {partyTick, trailTick} from './party';
import {PT, patternSample} from './patterns';
import {sparkTick, splinters} from './sparks';
import {crumble, splash, strike} from './fumes';
import {FORT, HUGE, hyp, hyp3} from '../core/math';
import {coverTick} from './cover';
import {tumbleTick} from './tumble';
import {groundTick} from './ground';
import {roadTick} from './roadMesh';
import {lakeTick} from './lakes';
import {plateAt} from '../world/fortress';
import {CHUTE, FALL} from '../sim/drop';
import {HP} from '../sim/happenings';
import {flagCloth, postLights} from './posts';
import {townLights} from './towns';
import {liftsDraw} from './lifts';
import {crateZ} from '../world/towns';
import {streamTick} from './stream';
import {weather} from './weather';
import {stormWall} from './storm';
import {AQ} from './quality';
import {gpuEnd, gpuStart} from '../dev/perf';
import {friends, named, shotTint, tint} from '../net/core';
import {WAR} from '../core/war';
import * as THREE from 'three';
import {LIGHT} from './look';
import {$} from '../core/dom';
import {WORLD, rnd} from '../core/math';
import {set} from '../core/settings';
import {cam, state} from '../core/state';
import {CL} from '../data/guns';
import {bladeFit, gunRange, maxHp, rad} from '../data/stats';
import {crateHp} from '../data/finds';
import {alive} from '../dev/panel';
import {seenT, uiDt} from '../game/loop';
import {deadTape, scrapping} from '../game/death';
import {hitV} from '../input/aim';
import {coarse, mouse, sticks} from '../input/devices';
import {TILT_N, TILT_U, updateCam} from './camera';
import {dirtBurst, dirtTick} from './dirt';
import {M, col, dummy, lam} from './engine';
import {
  BALL,
  RF,
  ballInView,
  ballShadowSeen,
  cullSetup,
  drawDecor,
  drawProx,
  inView,
  putLay,
  putS,
  putY,
  setCounts,
  shadowSeen,
  upl,
} from './fast';
import {glass, seeInto, syncBush} from './ghosts';
import {inSight} from './behind';
import {galaLamp} from './gala';
import {HERO, heroLamp, heroOn} from './hero';
import {tapeEnd, tapeShow} from './tape';
import {brief, menuOpen, menuShift} from '../ui/brief';
import {stride} from './soldiers';
import {labelK, nameSprite, placeBar, setName} from './labels';
import {applyLight, colOf, hueOf} from './light';
import {FL8, flashNew} from './muzzle';
import {shapeMesh} from './obstacles';
import {TM, buildTank, dropTank, veiled} from './tanks';
import {SH3, obTop} from '../sim/ballistics';
import {struck} from '../sim/junk';
import {barrelTilt, lean, trueAim} from '../sim/barrel';
import {drawUI} from '../ui/overlay';
import {ZON, groundZ, topZ} from '../world/height';
import {lakeAt, lakes} from '../world/land';
import {SCL} from '../world/obstacles';

/** how much soldiers glow now */
let hot = 0;
// draw one of every effect, invisibly small, on the title screen. The graphics driver prepares each effect the first time it is
// used, and doing that mid-fight (first hit bar, first lightning bolt) was a short freeze.
export function warmUp() {
  const f = new THREE.Vector3();
  state.camera.getWorldDirection(f).multiplyScalar(60).add(state.camera.position);
  if (!RF.wn) {
    RF.wn = nameSprite();
    const g = new THREE.MeshBasicMaterial({color: '#f2b134'});
    RF.wr = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.05, 3, 3), g);
    state.scene.add(RF.wr);
  } else if (RF.wn.parent !== state.scene) state.scene.add(RF.wn, RF.wr);
  // what lies outside the picture right now counts too: the searchlights of a base behind you used to be prepared at the first dusk
  if (!RF.seen) {
    RF.seen = [];
    state.scene.traverse((m: any) => {
      if (m.frustumCulled && (m.isMesh || m.isSprite)) {
        m.frustumCulled = false;
        RF.seen.push(m);
      }
    });
  }
  // (this one stays, unseen: throwing it away would throw the preparation away too)
  if (!RF.wf) {
    state.scene.add((RF.wf = flagCloth()));
    // and the painted concrete of the base, which may be far from where you start
    RF.wp = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({map: (RF.wf.material as any).map}));
    RF.wp.receiveShadow = true;
    state.scene.add(RF.wp);
    // a tank with a pattern may only turn up later
    state.scene.add((RF.wq = patternSample()));
    // and what turns see-through when it stands between you and your tank
    const map = (RF.wf.material as any).map,
      geometry = new THREE.PlaneGeometry(1, 1);
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3));
    RF.wg = glass([
      {geometry, material: lam('#fff', {vertexColors: true})},
      {geometry, material: lam('#fff', {map, side: THREE.DoubleSide})},
      {geometry, material: lam('#fff', {vertexColors: true, map, side: THREE.DoubleSide})}, // the beach umbrella
    ]);
    state.scene.add(RF.wg);
    // the lit windows of a base, which step aside for the camera like its walls
    const glow = new THREE.MeshBasicMaterial({color: '#ffc76e', transparent: true, polygonOffset: true});
    RF.wk = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), steady() ? cuts(glow) : glow);
    state.scene.add(RF.wk);
  }
  if (!FL8.length) flashNew();
  for (const m of [
    RF.wn,
    RF.wr,
    RF.wf,
    RF.wp,
    RF.wq,
    RF.wg,
    RF.wk,
    FL8[0].sp,
    M.pop[0],
    M.ring[0],
    M.shock[0],
    M.bars[0].bg,
    M.bars[0].fg,
  ]) {
    m.visible = true;
    m.position.copy(f);
    m.scale.set(0.001, 0.001, 0.001);
  }
  M.arc.setMatrixAt(0, dummy.matrix.makeScale(0.001, 0.001, 0.001).setPosition(f.x, f.y, f.z));
  M.arc.count = 1;
  M.arc.instanceMatrix.needsUpdate = true;
  M.arc.visible = true;
}
/** one bolt: a jagged line from one thing to the next, or out of the sky into it (f.up). i: which one, a: how bright, 0 to 1 */
const PTS = new Float32Array(21);
function drawArc(f: any, i: number, a: number) {
  const z0 = (f.z0 ??= topZ(f.x, f.y)) + (f.up || 24),
    z1 = (f.z1 ??= topZ(f.x2, f.y2)) + 24,
    long = hyp3(f.x2 - f.x, f.y2 - f.y, z1 - z0),
    // it flickers, and the bends are larger in a long bolt
    J = Math.min(24, 6 + long * 0.06);
  for (let k = 0; k < 7; k++) {
    const q = k / 6,
      j = k && k < 6 ? J : 0;
    PTS[k * 3] = f.x + (f.x2 - f.x) * q + rnd(-j, j);
    PTS[k * 3 + 1] = z0 + (z1 - z0) * q + rnd(-j, j) * 0.7;
    PTS[k * 3 + 2] = f.y + (f.y2 - f.y) * q + rnd(-j, j);
  }
  const m = M.arc.instanceMatrix.array,
    c = M.arc.instanceColor.array;
  for (let k = 0; k < 6; k++) {
    const p = k * 3;
    let dx = PTS[p + 3] - PTS[p],
      dy = PTS[p + 4] - PTS[p + 1],
      dz = PTS[p + 5] - PTS[p + 2];
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    dx /= l;
    dy /= l;
    dz /= l;
    // any two directions across it
    let ux = -dz,
      uz = dx;
    const h = Math.sqrt(ux * ux + uz * uz);
    if (h > 1e-4) ((ux /= h), (uz /= h));
    else ((ux = 1), (uz = 0));
    const vx = -dy * uz,
      vy = dx * uz - dz * ux,
      vz = dy * ux;
    for (let g = 0; g < 2; g++) {
      // the bright core, then the glow round it
      const n = (i * 6 + k) * 2 + g,
        w = (g ? 8.5 : 2.7) * (0.45 + 0.55 * a),
        o = n * 16,
        b = g ? 0.3 * a : a;
      m[o] = dx * l * 1.04;
      m[o + 1] = dy * l * 1.04;
      m[o + 2] = dz * l * 1.04;
      m[o + 4] = vx * w;
      m[o + 5] = vy * w;
      m[o + 6] = vz * w;
      m[o + 8] = ux * w;
      m[o + 9] = 0;
      m[o + 10] = uz * w;
      m[o + 12] = (PTS[p] + PTS[p + 3]) / 2;
      m[o + 13] = (PTS[p + 1] + PTS[p + 4]) / 2;
      m[o + 14] = (PTS[p + 2] + PTS[p + 5]) / 2;
      m[o + 15] = 1;
      c[n * 3] = b;
      c[n * 3 + 1] = b * (g ? 0.74 : 0.95);
      c[n * 3 + 2] = b * (g ? 0.16 : 0.62);
    }
  }
}
export function warmEnd() {
  for (const m of RF.seen ?? []) m.frustumCulled = true;
  RF.seen = null;
  // (they stay, unseen, or the preparation would be thrown away with them)
  RF.wn.visible = RF.wr.visible = false;
  RF.wf.visible =
    RF.wp.visible =
    RF.wq.visible =
    RF.wg.visible =
    RF.wk.visible =
    FL8[0].sp.visible =
    M.arc.visible =
    M.pop[0].visible =
    M.ring[0].visible =
    M.shock[0].visible =
      false;
}
// filter switched off mid-game: smooth edges in an off-screen picture instead, then copy it across
export function drawPlain(sc = state.scene, cm = state.camera) {
  if (!M.noAA) {
    state.renderer.render(sc, cm);
    return;
  }
  const v = state.renderer.getDrawingBufferSize(M.dbs || (M.dbs = new THREE.Vector2()));
  if (!M.rtA) {
    M.rtA = new THREE.WebGLRenderTarget(v.x, v.y, {
      samples: 4,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      stencilBuffer: true,
    });
    M.cs = new THREE.Scene();
    M.cs.add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          uniforms: {t: {value: M.rtA.texture}},
          depthTest: false,
          depthWrite: false,
          vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
          fragmentShader: 'uniform sampler2D t;varying vec2 vUv;void main(){gl_FragColor=vec4(texture2D(t,vUv).rgb,1.);}',
        }),
      ),
    );
  }
  if (M.rtA.width !== v.x || M.rtA.height !== v.y) M.rtA.setSize(v.x, v.y);
  state.renderer.setRenderTarget(M.rtA);
  state.renderer.render(sc, cm);
  state.renderer.setRenderTarget(null);
  state.renderer.render(M.cs, M.pc);
}
let shN = 0;
/** one picture through the drone filter (or plain, if that's switched off). `worn`: off a tape instead, 1 is the one of the title screen */
export function present(sc, cm, worn = 0) {
  const sm = state.renderer.shadowMap,
    every = sc === state.scene && RF.on && !RF.warm ? AQ.every : 1;
  sm.autoUpdate = every === 1;
  if (every > 1 && ++shN % every === 0) sm.needsUpdate = true;
  if (set.vhs) {
    gpuStart(0);
    state.renderer.setRenderTarget(M.rt);
    state.renderer.render(sc, cm);
    gpuEnd();
    gpuStart(1);
    softTick(cm);
    // (the title screen brings its own tape, see tape.ts)
    const title = heroOn(),
      dead = !title && deadTape();
    M.post.uniforms.film.value = title || dead || worn ? 0 : 1;
    M.post.uniforms.time.value = (performance.now() / 1000) % 1000;
    if (worn) tapeShow(() => state.renderer.render(M.ps, M.pc), M.pc, false, worn);
    else if ((title || dead) && sc === state.scene) tapeShow(() => state.renderer.render(M.ps, M.pc), M.pc, dead);
    else {
      if (!title && !scrapping()) tapeEnd();
      state.renderer.setRenderTarget(null);
      state.renderer.render(M.ps, M.pc);
    }
    gpuEnd();
  } else drawPlain(sc, cm);
}
/** how fast floating XP items turn, in radians a second: a full turn takes about 18 seconds (it was 7) */
const spinRate = () => (set.slowSpin !== false ? 0.35 : 0.9);
export function drawCrate(s, tpsC, ccx, ccz, fx, tn) {
  const e = shapeMesh(s.vk, s.vkind, s.vopt);
  let nf = 1;
  if (tpsC && s.k < 3) {
    const dx = s.x - ccx,
      dy = s.y - ccz,
      d2 = dx * dx + dy * dy;
    if (d2 < 90000) nf = Math.max(0, Math.min(1, (Math.sqrt(d2) - 70) / 230));
  }
  if (nf <= 0) return;
  const fly = fx && s.k < 3,
    ph = s.ph ?? (s.ph = Math.random() * 6.283);
  if (ZON && (s.zx !== s.x || s.zy !== s.y)) {
    s.zx = s.x;
    s.zy = s.y;
    s.zc = crateZ(s.x, s.y);
  }
  const fl = s.flashT ? Math.max(0, 1 - (tn - s.flashT) / 140) : 0,
    k = s.r * (SCL[s.vkind] || 1) * nf * (1 + 0.12 * fl),
    y = (s.zc || 0) + (fly ? s.r * (0.32 + 0.2 * Math.sin(state.now * 2.2 + ph)) : 0),
    cy = y + e.cy * k,
    r = e.R * k;
  BALL[0] = s.x;
  BALL[1] = cy;
  BALL[2] = s.y;
  BALL[3] = r;
  const v = e.a < e.cap && ballInView(),
    w = e.b < e.cap && ballShadowSeen();
  if (!v && !w) return;
  const ry = -s.ang - (fly ? state.now * spinRate() + ph : 0);
  if (v) putY(e.im.array, e.a++, s.x, y, s.y, ry, k);
  if (w) putY(e.sm.array, e.b++, s.x, y, s.y, ry, k);
}
// tread marks
const MARKS = 1700; // there is room for this many; the oldest make way
let markList: any[] | null = null, // the list of this island: a new one means a clean ground
  markN = 0, // how many have been written
  markEnd = 0; // when the last of them has faded
export function drawMarks() {
  if (!M.markF) return plainMarks();
  const A = M.mark.instanceMatrix.array,
    F = M.markF.array,
    l = state.marks;
  if (l !== markList) {
    markList = l;
    markN = markEnd = 0;
  }
  // a mark is written down once, when it is made. That it fades away, the graphics card works out by itself
  if (l.length) {
    const from = markN % MARKS,
      n = Math.min(l.length, MARKS);
    for (let i = l.length - n; i < l.length; i++, markN++) {
      const q = l[i],
        o = markN % MARKS,
        track = q.a != null, // a strip of track in the direction of travel. Otherwise a scorch mark: a round spot
        L = track ? q.l + 0.6 : q.s,
        w = track ? q.s * 1.5 : q.s,
        z = q.z || 0;
      // (on a bridge or a roof it lies level, at that height)
      putLay(A, o, q.x, q.y, track ? q.a : 0, L, w, 0.6, Math.abs(z - groundZ(q.x, q.y)) < 9 ? undefined : z);
      F[o * 2] = q.t;
      F[o * 2 + 1] = track ? Math.max(1, Math.round(L / 7)) : 0;
      markEnd = Math.max(markEnd, q.t + 8);
    }
    l.length = 0;
    // the piece of the ring that is new, in two parts when it goes round the end
    const one = Math.min(n, MARKS - from);
    for (const [at, k] of [
      [M.mark.instanceMatrix, 16],
      [M.markF, 2],
    ]) {
      at.addUpdateRange(from * k, one * k);
      if (n > one) at.addUpdateRange(0, (n - one) * k);
      at.needsUpdate = true;
    }
  }
  M.markT.value = state.now;
  M.mark.count = Math.min(markN, MARKS);
  M.mark.visible = state.now < markEnd || RF.warm > 0;
}
/** the earlier look: plain squares that shrink */
function plainMarks() {
  let n = 0;
  const A = M.mark.instanceMatrix.array;
  for (let i = 0; i < state.marks.length && n < MARKS; i++) {
    const q = state.marks[i],
      k = 1 - (state.now - q.t) / 8;
    if (k > 0) putLay(A, n++, q.x, q.y, 0, q.s * k, q.s * k, 0.6, Math.abs((q.z || 0) - groundZ(q.x, q.y)) < 9 ? undefined : q.z);
  }
  M.mark.count = n;
  M.mark.visible = n > 0 || RF.warm > 0;
  upl(M.mark.instanceMatrix, n, 16);
}
// hats lean and hop a little with the tank. Yours tucks away when the camera comes in close behind it, so it never blocks your view.
// So does what is on the aerial, and it sways. What hangs on the back stays where it is: it is behind you, below the gun.
function bitTick(m, t, R) {
  const dt = Math.min(0.05, uiDt || 0.016),
    v = hyp(t.vx, t.vy),
    k = nearK(t, R);
  for (const b of m.bits) {
    const top = b.on === 'tur';
    if (b.spin) {
      if (top) b.spin.rotation.y += dt * (1.5 + Math.min(16, v * 0.05));
      else b.spin.rotation.x += dt * (0.8 + Math.min(20, v * 0.06));
    }
    if (!top) continue;
    b.g.rotation.set(m.sr * 2.6, 0, m.sp * 2.6 + Math.min(0.22, v * 0.0009));
    b.k = (b.k ?? k) + (k - (b.k ?? k)) * (1 - Math.exp(-dt * 12));
    b.g.scale.setScalar(Math.max(0.001, b.k));
    b.g.visible = b.k > 0.02;
  }
}
/** 0 while the camera is right behind your own tank, 1 otherwise */
function nearK(t, R) {
  if (t !== state.P || !set.tps) return 1;
  const c = state.camera.position,
    d = hyp3(c.x - t.x, c.z - t.y, c.y - (t.z || 0) - R) / R;
  return Math.max(0.001, Math.min(1, (d - 3.6) / 1.8));
}
function hatTick(m, t, R) {
  const h = m.hat,
    dt = Math.min(0.05, uiDt || 0.016);
  h.g.rotation.set(m.sr * 1.4, 0, m.sp * 1.4);
  h.g.position.y = h.y + Math.min(0.12, (t.rk || 0) * 0.02);
  if (h.spin) h.spin.rotation.y += dt * (3 + Math.min(20, hyp(t.vx, t.vy) * 0.05));
  const k = nearK(t, R);
  h.k = (h.k ?? k) + (k - (h.k ?? k)) * (1 - Math.exp(-dt * 12));
  h.g.scale.setScalar(h.k);
  h.g.visible = h.k > 0.02;
}
export function render3D(dt) {
  applyLight();
  weather(dt);
  stormWall();
  skyTick(dt);
  updateCam(dt);
  brief();
  menuShift(uiDt || dt);
  if (HUGE) {
    groundTick();
    coverTick(dt);
    tumbleTick(dt);
    streamTick();
    roadTick();
    lakeTick();
  }
  syncBush();
  seeInto(uiDt || 0.016);
  if (RF.on) {
    cullSetup();
    drawDecor();
    drawProx();
  }
  // crates
  const cnt = {};
  const tpsC = set.tps && alive(),
    ccx = state.camera.position.x,
    ccz = state.camera.position.z;
  if (RF.on) {
    const tn = performance.now(),
      fx = set.floatXp !== false;
    for (const e of M.shV.values()) e.a = e.b = 0;
    for (let i = 0; i < state.shapes.length; i++) drawCrate(state.shapes[i], tpsC, ccx, ccz, fx, tn);
    for (const e of M.shV.values()) setCounts(e, e.a, e.b, 3);
  } else
    for (const s of state.shapes) {
      const e = shapeMesh(s.vk, s.vkind, s.vopt),
        i = cnt[s.vk] || 0;
      if (i >= e[0].instanceMatrix.count) continue;
      let nf = 1;
      if (tpsC && s.k < 3) {
        const dc = hyp(s.x - ccx, s.y - ccz);
        if (dc < 300) nf = Math.max(0, Math.min(1, (dc - 70) / 230));
      }
      if (nf <= 0) continue;
      const fl = s.flashT ? Math.max(0, 1 - (performance.now() - s.flashT) / 140) : 0;
      const fly = set.floatXp !== false && s.k < 3,
        ph = s.ph ?? (s.ph = Math.random() * 6.283);
      if (ZON && (s.zx !== s.x || s.zy !== s.y)) {
        s.zx = s.x;
        s.zy = s.y;
        s.zc = crateZ(s.x, s.y);
      }
      dummy.position.set(s.x, (s.zc || 0) + (fly ? s.r * (0.32 + 0.2 * Math.sin(state.now * 2.2 + ph)) : 0), s.y);
      dummy.rotation.set(0, -s.ang - (fly ? state.now * spinRate() + ph : 0), 0);
      dummy.scale.setScalar(s.r * (SCL[s.vkind] || 1) * nf * (1 + 0.12 * fl));
      dummy.updateMatrix();
      for (const m of e) m.setMatrixAt(i, dummy.matrix);
      cnt[s.vk] = i + 1;
    }
  if (!RF.on)
    for (const [k, e] of M.shV) {
      const c = cnt[k] || 0;
      for (const m of e) {
        m.count = c;
        m.instanceMatrix.needsUpdate = true;
      }
    }
  if (M.isl) M.isl.tick(performance.now() / 1000, M.night || 0);
  for (const f of FL8) {
    if (f.life <= 0) {
      f.sp.visible = false;
      continue;
    }
    f.life -= dt;
    const k = Math.max(0, f.life / f.l0);
    f.sp.material.opacity = k;
    f.sp.scale.setScalar(f.sz * (1.25 - 0.25 * k));
  }
  // aim line while the aim stick is held: amber, red when aim assist is on a target
  {
    if (!M.aimL) {
      const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
      M.aimL = new THREE.Mesh(
        g,
        new THREE.MeshBasicMaterial({color: '#ffcf7a', transparent: true, opacity: 0.35, depthWrite: false, fog: false}),
      );
      M.aimL.renderOrder = 3;
      state.scene.add(M.aimL);
    }
    if (M.aimL.parent !== state.scene) state.scene.add(M.aimL);
    if (!M.aimR) {
      M.aimR = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 28).rotateX(-Math.PI / 2), M.aimL.material.clone());
      M.aimR.renderOrder = 3;
    }
    if (M.aimR.parent !== state.scene) state.scene.add(M.aimR);
    const want =
      set.aimLine &&
      state.P &&
      !state.P.dead &&
      $('tree').hidden &&
      state.aimWant != null &&
      (sticks.R || state.tapT > 0 || (mouse.on && !coarse));
    M.aimA = (M.aimA || 0) + ((want ? 1 : 0) - (M.aimA || 0)) * (1 - Math.exp(-dt * 14));
    const on = M.aimA > 0.02 && state.P && !state.P.dead;
    M.aimL.visible = M.aimR.visible = !!on;
    if (on) {
      const rng = gunRange(state.P),
        lk = state.aimLock && state.aimLock.o && !state.aimLock.o.dead ? state.aimLock.o : null;
      const L = lk
        ? Math.max(60, hyp(lk.x - state.P.x, lk.y - state.P.y) - (lk.r || 30))
        : mouse.on && !coarse && !sticks.R
          ? Math.min(rng, hyp(hitV.x - state.P.x, hitV.z - state.P.y))
          : rng;
      const col = lk ? '#e8402f' : '#f0a830';
      const rx = lk ? lk.x : state.P.x + Math.cos(state.P.ang) * L,
        ry = lk ? lk.y : state.P.y + Math.sin(state.P.ang) * L,
        rr = lk ? (lk.r || 30) * 1.35 + 10 : 22,
        z0 = (state.P.z || 0) + 21,
        z1 = topZ(rx, ry) + 22;
      M.aimL.position.set(state.P.x, z0, state.P.y);
      M.aimL.rotation.set(0, -state.P.ang, Math.atan2(z1 - z0, L), 'YXZ');
      M.aimL.scale.set(hyp(L, z1 - z0), 1, lk ? 7 : 5);
      M.aimL.material.color.set(col);
      M.aimL.material.opacity = (lk ? 0.6 : 0.42) * M.aimA;
      M.aimR.position.set(rx, z1, ry);
      M.aimR.scale.setScalar(rr * (lk ? 1 + 0.06 * Math.sin(performance.now() / 90) : 1));
      M.aimR.material.color.set(col);
      M.aimR.material.opacity = (lk ? 0.75 : 0.4) * M.aimA;
    }
  }
  // bullets
  let nb = 0,
    nt = 0;
  bladeStart();
  for (const b of state.bullets) {
    if (b.swing) {
      drawSlash(b);
      continue;
    }
    if (b.roll) {
      drawWheel(b);
      continue;
    }
    const trap = b.trap,
      m = trap ? M.trap : M.bul,
      i = trap ? nt : nb;
    if (i >= m.instanceMatrix.count) continue;
    const by = SH3() && b.z != null ? b.z : (b.z || 0) + (trap ? b.r * 0.5 : 18 + b.r * 0.3);
    // a fight behind you costs nothing
    if (RF.on && !inView(b.x, by, b.y, b.r + (trap ? 90 : 4))) continue;
    if (trap) {
      dummy.position.set(b.x, by, b.y);
      dummy.rotation.set(0, b.rot, 0);
      dummy.scale.set(b.r, b.r * 0.9, b.r);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    } else putS(m.instanceMatrix.array, i, b.x, by, b.y, b.r, b.r, b.r);
    col.copy(
      b.hue != null
        ? hueOf(b)
        : colOf(
            b.nade
              ? fuseCol(b)
              : b.pull
                ? '#3a2a5a'
                : b.slow
                  ? '#bfefff'
                  : b.burn
                    ? '#ff7a2f'
                    : b.zap
                      ? '#ffe14d'
                      : b.leech
                        ? '#c0304a'
                        : b.boom && trap
                          ? '#ff9f40'
                          : shotTint(b.own),
          ),
    );
    m.setColorAt(i, col);
    if (trap) nt++;
    else nb++;
  }
  {
    let nr = 0;
    // (without trails, as chosen: only a glow around the shot itself)
    const halo = !set.trails && fineNow();
    if (set.trails || halo)
      for (const b of state.bullets) {
        if (b.trap || b.swing || nr >= 1400) continue;
        const sp = hyp(b.vx, b.vy);
        if (sp < 120) continue;
        if (Math.abs(b.x - cam.x) > 2600 || Math.abs(b.y - cam.y) > 2600) continue;
        if (RF.on && !inView(b.x, b.z || 0, b.y, 190)) continue;
        const L = halo ? b.r * 0.9 : Math.min(150, Math.max(18, sp * 0.06)),
          th = halo ? b.r * 0.85 : Math.max(2, b.r * 0.55);
        dummy.position.set(b.x, SH3() && b.z != null ? b.z : (b.z || 0) + 18 + b.r * 0.3, b.y);
        dummy.rotation.set(0, -Math.atan2(b.vy, b.vx), SH3() ? Math.atan2(b.vz || 0, hyp(b.vx, b.vy)) : 0);
        dummy.scale.set(L, th, th);
        dummy.updateMatrix();
        M.trc.setMatrixAt(nr, dummy.matrix);
        col
          .set(
            b.hue != null
              ? 'hsl(' + b.hue + ',85%,60%)'
              : b.slow
                ? '#9fe8ff'
                : b.burn
                  ? '#ff7a2f'
                  : b.zap
                    ? '#ffe14d'
                    : b.pull
                      ? '#a070ff'
                      : b.sol
                        ? '#fff0b0'
                        : shotTint(b.own),
          )
          .multiplyScalar(0.85);
        M.trc.setColorAt(nr++, col);
      }
    M.trc.count = nr;
    M.trc.visible = nr > 0 || RF.warm > 0;
    upl(M.trc.instanceMatrix, nr, 16);
    upl(M.trc.instanceColor, nr, 3);
  }
  for (const [m, c] of [
    [M.bul, nb],
    [M.trap, nt],
  ]) {
    m.count = c;
    m.visible = c > 0 || RF.warm > 0;
    upl(m.instanceMatrix, c, 16);
    upl(m.instanceColor, c, 3);
  }
  // glow pools under shots, gate lamps, and the searchlight
  postLights();
  townLights();
  liftsDraw();
  {
    let ng = 0;
    const gk = 0.22 + 1.05 * M.night,
      gm = M.glow,
      fog = state.scene.fog;
    const put = (x, y, sz, c, a) => {
      if (ng >= 1800) return;
      if (HP.storm > 0) {
        // light doesn't carry through a storm: pools of light fade into it like everything else
        const q = Math.max(0, Math.min(1, (hyp(x - cam.x, y - cam.y) - fog.near) / (fog.far * 0.8 - fog.near)));
        a *= 1 - HP.storm * q * q * (3 - 2 * q);
        if (a < 0.01) return;
      }
      const l = lakes.length ? lakeAt(x, y) : null;
      putLay(gm.instanceMatrix.array, ng, x, y, 0, sz, sz, 1.6, l && l.z > groundZ(x, y) ? l.z : undefined);
      col.copy(c.isColor ? c : colOf(c)).multiplyScalar(a);
      gm.setColorAt(ng++, col);
    };
    for (const b of state.bullets) {
      if (b.swing) continue;
      if (Math.abs(b.x - cam.x) > 2600 || Math.abs(b.y - cam.y) > 2600) continue;
      put(
        b.x,
        b.y,
        Math.min(460, Math.max(b.sol ? 60 : b.hk > 1 ? 54 : 80, b.r * 10)),
        b.hue != null
          ? hueOf(b)
          : b.slow
            ? '#9fe8ff'
            : b.burn
              ? '#ff7a2f'
              : b.zap
                ? '#ffe14d'
                : b.pull
                  ? '#a070ff'
                  : b.sol
                    ? '#fff0b0'
                    : shotTint(b.own),
        gk * (b.trap ? 0.45 : 0.8),
      );
    }
    if (M.night > 0.05) {
      const sb = set.softBeacon !== false;
      put(WORLD / 2, WORLD / 2, 2700, '#ffb347', M.night * (sb ? 0.17 : 0.3));
      for (const L of M.lamps) put(L[0], L[1], 420, '#ffb347', M.night * (sb ? 0.8 : 1.1));
      for (const L of M.postLamps ?? [])
        if (Math.abs(L[0] - cam.x) < 4500 && Math.abs(L[1] - cam.y) < 4500) put(L[0], L[1], L[2], '#ffb347', M.night * 0.75);
      if (state.P && !state.P.dead) put(state.P.x, state.P.y, rad(state.P) * 11, '#ffd9a0', M.night * 0.38);
    }
    for (const f of state.fx) if (!f.bolt && !f.ring) put(f.x, f.y, f.r * 6, f.c, gk * (1 - f.t / 0.35));
    gm.count = ng;
    gm.visible = ng > 0 || RF.warm > 0;
    upl(gm.instanceMatrix, ng, 16);
    upl(gm.instanceColor, ng, 3);
    const h = M.head;
    if (galaLamp(h)) {
      // (you won, and stand in its light)
    } else if (state.P && !state.P.dead && M.night > 0.02) {
      const R = rad(state.P);
      const tp = set.tps,
        far = tp ? 1500 : 700;
      h.intensity = (tp ? 3.6 : 2.8) * M.night * LIGHT * (styleOn() ? 0.5 : 1);
      h.distance = tp ? 2800 : 1700;
      h.angle = tp ? 0.44 : 0.52;
      h.penumbra = tp ? 0.95 : 0.55;
      // in third person it throws a long beam down the road ahead instead of a pool around the tank
      h.position.set(state.P.x + Math.cos(state.P.ang) * R, (state.P.z || 0) + R * (tp ? 1.9 : 1.4), state.P.y + Math.sin(state.P.ang) * R);
      // (it leans with the tank on a slope)
      const up = (state.P.gx || 0) * Math.cos(state.P.ang) + (state.P.gy || 0) * Math.sin(state.P.ang);
      h.target.position.set(state.P.x + Math.cos(state.P.ang) * far, (state.P.z || 0) + up * far, state.P.y + Math.sin(state.P.ang) * far);
    } else if (!heroLamp(h)) h.intensity = 0;
  }
  // base guards
  if (RF.on) {
    const tt = seenT,
      tp = set.tps && alive(),
      // how many of each kind and pose are in view, and in reach of the shadow
      men = set.soldiers !== false ? M.men : null,
      sets = men ? men.flat() : [M.solS, M.opsS],
      // (in the detailed ones the graphics card moves the legs, so there are two sets for each kind, near and far, not one for each pose)
      own = men && !!men[0][0].wk,
      n = sets.map(() => 0),
      sn = sets.map(() => 0);
    let nc = 0;
    for (const q of state.sold) {
      const run = hyp(q.vx, q.vy) > 5,
        kit = q.side ? (friends(q, state.P) ? 2 : 3) : q.elite ? 1 : 0,
        i = own
          ? kit * 2 + (Math.abs(q.x - cam.x) + Math.abs(q.y - cam.y) > 1100 ? 1 : 0)
          : men
            ? kit * 3 + (run ? stride(tt * 8.5 + q.ph) : 0)
            : q.elite
              ? 1
              : 0,
        e = sets[i],
        up = q.air > 0 ? q.air * 620 : 0;
      if (n[i] >= e.cap || sn[i] >= e.cap) continue;
      let qs = 1;
      if (tp) {
        const dc = hyp(q.x - ccx, q.y - ccz);
        if (dc < 260) qs = Math.max(0, (dc - 60) / 200);
      }
      if (qs <= 0) continue;
      const y =
          up +
          ((FORT && plateAt(q.x, q.y)?.h) || groundZ(q.x, q.y)) +
          (run ? (men ? Math.abs(Math.cos((tt * 8.5 + q.ph) * 1.571)) * 1.6 : Math.abs(Math.sin(tt * 14 + q.ph)) * 3) : 0),
        k = q.r * qs,
        cy = y + e.cy * k,
        r = e.R * k;
      if (inView(q.x, cy, q.y, r)) {
        if (own) {
          const w = e.wk.array;
          // he falls into step and comes to a stop, instead of switching
          q.gait = Math.max(0, Math.min(1, (q.gait ?? 0) + (run ? 7.2 : -7.2) * Math.min(0.05, uiDt || 0.016)));
          w[n[i] * 2] = (tt * 8.5 + q.ph) * 1.571;
          w[n[i] * 2 + 1] = q.gait;
        }
        putY(e.im.array, n[i]++, q.x, y, q.y, -q.ang, k);
      }
      if (shadowSeen(q.x, cy, q.y, r)) putY(e.sm.array, sn[i]++, q.x, y, q.y, -q.ang, k);
      if (up && nc < 24) {
        const c = M.chute;
        putY(c.im.array, nc, q.x, y, q.y, tt * 0.3 + q.ph, k);
        putY(c.sm.array, nc++, q.x, y, q.y, tt * 0.3 + q.ph, k);
      }
    }
    for (let i = 0; i < sets.length; i++) {
      setCounts(sets[i], n[i], sn[i], 3);
      if (own) upl(sets[i].wk, n[i], 2);
    }
    setCounts(M.chute, nc, nc, 3);
    for (const e of men ? [M.solS, M.opsS] : M.men.flat()) if (e.a || e.b || RF.warm > 0) setCounts(e, 0, 0, 3);
  } else {
    let n = 0;
    const tt = performance.now() / 1000;
    for (const q of state.sold) {
      if (n >= 80) break;
      const run = hyp(q.vx, q.vy) > 5;
      dummy.position.set(q.x, groundZ(q.x, q.y) + (run ? Math.abs(Math.sin(tt * 14 + q.ph)) * 3 : 0), q.y);
      dummy.rotation.set(0, -q.ang, 0);
      let qs = 1;
      if (set.tps && alive()) {
        const dc = hyp(q.x - state.camera.position.x, q.y - state.camera.position.z);
        if (dc < 260) qs = Math.max(0, (dc - 60) / 200);
      }
      dummy.scale.setScalar(q.r * qs);
      dummy.updateMatrix();
      M.sol.setMatrixAt(n, dummy.matrix);
      M.solH.setMatrixAt(n, dummy.matrix);
      M.solG.setMatrixAt(n, dummy.matrix);
      n++;
    }
    for (const m of [M.sol, M.solH, M.solG]) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
  }
  // at night the drone sees heat: whatever is alive stands out a little from the dark ground
  const warmth = set.thermal !== false ? Math.round(Math.max(0, Math.min(1, (M.night - 0.3) / 0.6)) * 20) / 66 : 0;
  if (warmth !== hot && RF.on && M.men) {
    hot = warmth;
    for (const e of M.men.flat()) for (const x of e.main) glow(x.material, 0, hot);
  }
  // tread marks
  drawMarks();
  // tanks
  let chutes = 0,
    made = 0;
  const live = new Set(),
    beyond = t => hyp(t.x - state.camera.position.x, t.y - state.camera.position.z) > state.scene.fog.far + 150,
    menu = menuOpen() || scrapping(); // name tags would only clutter the picture behind a menu
  for (const t of heroOn() ? [...state.tanks, HERO.t] : state.tanks) {
    live.add(t.id);
    let m = TM.get(t.id);
    if (!m || m.cls !== t.cls || m.fit !== bladeFit(t) || m.col !== t.col || m.look !== t.look) {
      // bots look all different, so a new model costs something: none for those nobody can see, and one per picture for the others
      if (t.sk && set.tps && beyond(t)) {
        if (m) (dropTank(m), TM.delete(t.id));
        continue;
      }
      if (t.sk && made++) {
        if (!m) continue;
      } else {
        if (m) dropTank(m);
        m = buildTank(t);
        TM.set(t.id, m);
      }
    }
    const R = rad(t);
    // its parachute springs open, and falls together once it has landed
    if (M.bigChute && t.dropT != null && (t.drop !== FALL || t.cut) && chutes < 64) {
      const age = state.now - t.dropT,
        // (cut loose: it stays behind up there while the tank falls away)
        up = t.drop === FALL || (t.cut && t.air && !t.soar) ? 420 * age : 0,
        k = t.drop === CHUTE || t.soar ? 1 - Math.exp(-age * 7) * Math.cos(age * 11) : 1 - age / 0.6;
      if (k > 0.02) {
        const c = M.bigChute;
        putY(c.im.array, chutes, t.x, (t.z || 0) + up, t.y, t.id, k * R);
        putY(c.sm.array, chutes++, t.x, (t.z || 0) + up, t.y, t.id, k * R);
      } else if (t.drop !== CHUTE && !t.soar) t.dropT = null;
    }
    m.g.position.set(t.x, t.z || 0, t.y);
    m.g.scale.setScalar(R);
    // lean with the ground: up vector follows the slope normal (smoothed so ramps don't snap)
    {
      const nx = -(t.gx || 0),
        nz = -(t.gy || 0);
      if (nx || nz || m.tilt) {
        const k = 1 - Math.exp(-Math.min(0.05, uiDt || 0.016) * 12);
        m.tx = (m.tx || 0) + (nx - (m.tx || 0)) * k;
        m.tz = (m.tz || 0) + (nz - (m.tz || 0)) * k;
        m.tilt = Math.abs(m.tx) + Math.abs(m.tz) > 1e-4;
        TILT_N.set(m.tx, 1, m.tz).normalize();
        m.g.quaternion.setFromUnitVectors(TILT_U, TILT_N);
      }
    }
    // third person: tanks past the fog line aren't drawn at all
    {
      const cull = set.tps && beyond(t);
      m.g.visible = !cull;
      if (m.sh) {
        const on = !cull && shadowSeen(t.x, t.z || 0, t.y, m.br * R);
        for (const x of m.sh) x.visible = on;
      }
      if (cull) {
        if (m.name) m.name.visible = false;
        m.bar.bg.visible = m.bar.fg.visible = false;
        continue;
      }
    }
    {
      // (a flash every 0.3 s at most: under steady fire a tank stood there all white)
      if (t.lastHit > (m.hit ?? -1) + 0.3 || t.lastHit < (m.hit ?? -1)) m.hit = t.lastHit;
      const f = set.flash ? Math.max(0, 1 - (state.now - (m.hit ?? -9)) / 0.13) : 0,
        w = t === state.P ? 0 : warmth, // engines glow for the night camera
        q = Math.round(f * 8) + w * 100;
      if (q !== (m.fl || 0)) {
        m.fl = q;
        const e = Math.round(f * 8) / 8;
        for (const x of m.mats) glow(x, e, w);
      }
    }
    // suspension: the hull squats back when accelerating, dives when braking and rolls into turns (springy, slight overshoot)
    {
      const dt = Math.min(0.05, uiDt || 0.016),
        ha = t.ha ?? t.ang,
        hx = Math.cos(ha),
        hy = Math.sin(ha);
      if (m.pvx == null) {
        m.pvx = t.vx;
        m.pvy = t.vy;
        m.sp = 0;
        m.spv = 0;
        m.sr = 0;
        m.srv = 0;
        m.hull.rotation.order = 'YXZ';
        m.tur.rotation.order = 'YXZ';
      }
      const ax = (t.vx - m.pvx) / dt,
        ay = (t.vy - m.pvy) / dt;
      m.pvx = t.vx;
      m.pvy = t.vy;
      const af = ax * hx + ay * hy,
        al = -ax * hy + ay * hx;
      const tp = Math.max(-0.085, Math.min(0.085, -af / 2600)),
        tr = Math.max(-0.07, Math.min(0.07, al / 3000)),
        w = 10,
        z = 0.42;
      if ((t.jx || t.jy) && state.now - t.jT < 0.1) {
        // a hit pushes it over, away from the blow
        m.spv = Math.max(-3, Math.min(3, m.spv + (t.jx * hx + t.jy * hy) * 2.2));
        m.srv = Math.max(-3, Math.min(3, m.srv + (t.jx * hy - t.jy * hx) * 2.2));
      }
      t.jx = t.jy = 0;
      m.spv += (w * w * (tp - m.sp) - 2 * z * w * m.spv) * dt;
      m.sp += m.spv * dt;
      m.srv += (w * w * (tr - m.sr) - 2 * z * w * m.srv) * dt;
      m.sr += m.srv * dt;
      const ta = CL[t.cls].spin ? t.spinA : t.ang,
        rel = ta - ha,
        cr = Math.cos(rel),
        sr = Math.sin(rel);
      m.hull.rotation.set(m.sp, -ha, m.sr);
      const bl = blow(t);
      m.tur.rotation.set(m.sp * cr + m.sr * sr, -ta - bl[0], m.sr * cr - m.sp * sr + bl[1]);
      // the barrel is held steady while the tank leans and rocks under it: it points where the shell will go
      if (m.gun)
        m.gun.rotation.z = barrelTilt(t, dt) - (trueAim() && !CL[t.cls].g[0].swing ? lean(-m.tx, -m.tz, ta) + m.sr * cr - m.sp * sr : 0);
      if (CL[t.cls].g[0].saw) drawSaw(t, R, m.fit);
      // turret kicks back along the barrel when firing and springs forward again
      t.rk = (t.rk || 0) * Math.exp(-dt * 11);
      if (m.tb == null) m.tb = m.tur.position.clone();
      m.tur.position.set(m.tb.x - Math.cos(ta) * t.rk, m.tb.y, m.tb.z - Math.sin(ta) * t.rk);
    }
    if (m.hat) hatTick(m, t, R);
    if (m.bits?.length) bitTick(m, t, R);
    m.st.visible = t.slowT > 0 || t.burnT > 0;
    if (m.st.visible) m.st.material.color.set(t.burnT > 0 ? '#ff7a2f' : '#9fe8ff');
    const v =
        veiled(t) ||
        (t !== state.P &&
          (M.night > 0.55 || HP.storm > 0.5) &&
          state.P &&
          !state.P.dead &&
          hyp(t.x - state.P.x, t.y - state.P.y) > (M.night > 0.55 ? 650 : 1000)),
      mh = maxHp(t),
      bare = t.hp < mh - 0.5 && !v && !(t === state.P && set.tps),
      tag = m.name && !v && t.cls !== 'truck' && t.cls !== 'gunship', // a truck needs no name tag
      see = tag || bare ? inSight(t, (t.z || 0) + R * 1.3, uiDt || 0.016) : 1;
    if (m.g.visible) trailTick(t, m);
    if (m.name) {
      m.name.visible = tag && see > 0.04 && !menu;
      m.name.material.opacity = see;
      if (named(t)) setName(m.name, t.name + (t.rv ? '' : ' · ' + t.lvl) + (t.pl?.rank ? ' ★' + t.pl.rank : ''), tint(t));
      // somebody else: how strong, but not who. (A player's own colour or stars would say it as well)
      else setName(m.name, 'Lv ' + t.lvl, WAR.on ? tint(t) : undefined);
      m.name.position.set(t.x, (t.z || 0) + R * 1.6 + 48, t.y);
      const nk = labelK(t.x, t.y);
      m.name.scale.set(190 * nk, 36 * nk, 1);
    }
    if (bare && see > 0.5 && !menu) placeBar(m.bar, t.x, (t.z || 0) + R * 1.6 + 22, t.y, R * 2.2, t.hp / mh);
    else m.bar.bg.visible = m.bar.fg.visible = false;
  }
  if (M.bigChute) setCounts(M.bigChute, chutes, chutes, 3);
  for (const [id, m] of TM)
    if (!live.has(id)) {
      dropTank(m);
      TM.delete(id);
    }
  // crate health bars near the camera
  let bi = 0;
  for (const s of state.shapes) {
    if (bi >= M.bars.length || menu) break;
    const full = crateHp(s);
    if (s.hp >= full || Math.abs(s.x - cam.x) > 1700 || Math.abs(s.y - cam.y) > 1700) continue;
    if (inSight(s, (s.zc || 0) + s.r, uiDt || 0.016) < 0.5) continue;
    placeBar(M.bars[bi++], s.x, (s.zc || 0) + s.r * 1.6 + 16, s.y, Math.max(30, s.r * 1.5), s.hp / full);
  }
  for (const q of state.sold) {
    if (bi >= M.bars.length || menu) break;
    if (q.dead || q.hp >= q.mhp || Math.abs(q.x - cam.x) > 1700 || Math.abs(q.y - cam.y) > 1700) continue;
    const z = topZ(q.x, q.y);
    if (inSight(q, z + q.r * 2, uiDt || 0.016) < 0.5) continue;
    placeBar(M.bars[bi++], q.x, z + q.r * 2.6 + 18, q.y, 46, q.hp / q.mhp);
  }
  // trees and cars that were just hit. (On a tree beside its stem, not up in the leaves)
  for (const o of struck) {
    if (bi >= M.bars.length || menu) break;
    if (o.gone || o.hp >= o.mhp || Math.abs(o.x - cam.x) > 1700 || Math.abs(o.y - cam.y) > 1700) continue;
    const h = Math.min(obTop(o), (o.gz ?? 0) + 105);
    if (inSight(o, h, uiDt || 0.016) < 0.5) continue;
    placeBar(M.bars[bi++], o.x, h + 14, o.y, 64, o.hp / o.mhp);
  }
  for (; bi < M.bars.length; bi++) M.bars[bi].bg.visible = M.bars[bi].fg.visible = false;
  // effects
  let ip = 0,
    ir = 0,
    il = 0,
    is = 0;
  dirtTick(uiDt || 0.016);
  wreckTick(uiDt || 0.016);
  puffTick(uiDt || 0.016);
  sparkTick(uiDt || 0.016);
  partyTick(uiDt || 0.016);
  PT.value = (PT.value + Math.min(0.05, uiDt || 0.016)) % 1000;
  lifeTick(uiDt || 0.016);
  for (const f of state.fx) {
    const k = f.t / 0.35;
    if (f.fire && !f.spawned) {
      f.spawned = 1;
      blast(f.x, f.y, f.z ?? topZ(f.x, f.y), Math.min(135, f.r * 0.55));
    }
    // splash shockwave: a low solid ring you can see from the side, racing out to the exact splash edge
    if (f.shock) {
      if (!f.fire && !f.spawned && fineNow()) {
        f.spawned = 1;
        const g = topZ(f.x, f.y),
          z = f.z || g;
        if (hyp(f.x - cam.x, f.y - cam.y) < 2200) splash(f.x, f.y, z, f.r, Math.min(g, z), dustOf(f.x, f.y));
      }
      const m = M.shock[is++];
      if (!m) continue;
      const e = 1 - Math.pow(1 - k, 3),
        R = Math.max(4, f.r * e);
      m.position.set(f.x, 2 + (f.z || 0), f.y);
      m.scale.set(R, Math.min(130, f.r) * (1 - k * 0.75), R);
      m.material.color.set(f.c);
      m.material.opacity = f.al * Math.pow(1 - k, 0.7);
      m.visible = true;
      continue;
    }
    if (f.dirt && set.dirt !== false) {
      if (!f.spawned) {
        f.spawned = 1;
        dirtBurst(f);
      }
      continue;
    }
    if (f.bolt) {
      if (il < ARCS) drawArc(f, il++, 1 - k);
    } else if (f.ring) {
      const m = M.ring[ir++];
      if (!m) continue;
      m.position.set(f.x, 3 + (f.z ?? (f.z = topZ(f.x, f.y))), f.y);
      m.scale.setScalar(Math.max(1, f.r * k));
      m.material.color.set(f.c);
      m.material.opacity = (1 - k) * (f.al || 1);
      m.visible = true;
    } else if (fineNow()) {
      if (f.spawned) continue;
      f.spawned = 1;
      if (hyp(f.x - cam.x, f.y - cam.y) > 1900) continue;
      const g = topZ(f.x, f.y),
        z = (f.z ?? g) + 16;
      if (f.pop) {
        crumble(f.x, f.y, z, Math.min(70, f.r), Math.min(g, z), '#c9b48c');
        splinters(f.x, f.y, z, Math.min(14, 5 + f.r / 4));
      } else strike(f.x, f.y, z, Math.max(14, f.r * 1.3), f.c);
    } else {
      const m = M.pop[ip++];
      if (!m) continue;
      m.position.set(f.x, 16 + (f.z ?? (f.z = topZ(f.x, f.y))), f.y);
      m.scale.setScalar(f.r * (0.6 + k * 1.1));
      m.material.color.set(f.c);
      m.material.opacity = 0.85 * (1 - k);
      m.visible = true;
    }
  }
  for (; is < M.shock.length; is++) M.shock[is].visible = false;
  for (; ip < M.pop.length; ip++) M.pop[ip].visible = false;
  for (; ir < M.ring.length; ir++) M.ring[ir].visible = false;
  M.arc.count = il * 12;
  M.arc.visible = il > 0 || RF.warm > 0;
  if (il) {
    upl(M.arc.instanceMatrix, il * 12, 16);
    upl(M.arc.instanceColor, il * 12, 3);
  }
  bladeEnd();
  if (RF.warm > 0) warmUp();
  present(state.scene, state.camera);
  if (RF.warm > 0 && --RF.warm === 0) {
    warmEnd();
    if (M.isl.tiles) for (const m of M.isl.tiles) m.frustumCulled = true;
  }
  drawUI();
}
