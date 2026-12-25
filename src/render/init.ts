import {styleOn} from '../core/artStyle';
import {initStyle} from './style';
import {GFX, whatDraws} from '../dev/perf';
import {AQ} from './quality';
import * as THREE from 'three';
import {richOn} from './bake';
import {bigChuteSet, chuteSet, myChuteSet, soldierSets, trooperSets} from './soldiers';
import {keepLook, LIGHT} from './look';
import {gl} from '../core/dom';
import {WORLD} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {coarse} from '../input/devices';
import {M, VHS, VHS_PAINT, lam, onResize, tex} from './engine';
import {LAZY, RF, fastSet, weldGeo} from './fast';
import {mkBar} from './labels';
import {fineOn} from './fine';
import {initFlashes, streakMat} from './fumes';
import {initSoft} from './soft';

/** bolts of lightning at once */
export const ARCS = 24;
export function initGL() {
  RF.on = set.fastDraw !== false;
  // the drone filter draws the world into a smaller picture first, so 4x edge smoothing on the full-size canvas did nothing but use memory
  M.noAA = RF.on && set.vhs;
  state.renderer = new THREE.WebGLRenderer({canvas: gl, antialias: !M.noAA, powerPreference: 'high-performance'});
  whatDraws();
  keepLook(state.renderer);
  initStyle();
  state.renderer.shadowMap.enabled = true;
  state.renderer.shadowMap.type = THREE.PCFShadowMap;
  state.scene = new THREE.Scene();
  state.scene.background = new THREE.Color('#9fb3ad');
  // what is hidden needs no place in the world: the tanks beyond the haze alone are hundreds of parts
  if (RF.on)
    state.scene.updateMatrixWorld = function (this: THREE.Scene, force?: boolean) {
      for (const c of this.children) if (c.visible) c.updateMatrixWorld(force);
    };
  RF.sg = new THREE.Group();
  RF.root = new THREE.Object3D();
  if (RF.on) {
    const sr = state.renderer.shadowMap.render;
    state.renderer.shadowMap.render = (l, sc, c) => sr.call(state.renderer.shadowMap, l, sc === state.scene ? RF.root : sc, c);
  }
  state.scene.fog = new THREE.Fog('#9fb3ad', 3000, 7200);
  state.camera = new THREE.PerspectiveCamera(46, 1, 10, 9000);
  M.hemi = new THREE.HemisphereLight('#f6eed2', '#514c35', 0.78 * LIGHT);
  state.scene.add(M.hemi);
  state.sun = new THREE.DirectionalLight('#fff2d6', 0.82 * LIGHT);
  state.sun.castShadow = set.shadows;
  state.sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(state.sun.shadow.camera, {left: -1500, right: 1500, top: 1500, bottom: -1500, near: 10, far: 3600});
  // (moved out along the surface instead of towards the sun: shadows start at the foot of a thing, not a step away from it)
  state.sun.shadow.bias = -0.0005;
  state.sun.shadow.normalBias = 2.2;
  state.scene.add(state.sun, state.sun.target);
  // ground
  const gt = tex((g, n) => {
    g.fillStyle = '#f4f2ea';
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(60,55,40,.14)' : 'rgba(255,255,255,.5)';
      g.fillRect(Math.random() * n, Math.random() * n, 2, 2);
    }
    for (let i = 0; i < 5; i++) {
      const X = Math.random() * n,
        Y = Math.random() * n,
        r = 20 + Math.random() * 40;
      // a patch that crosses the edge of the tile carries on from the other side, so the repeat has no straight cut lines
      for (const ox of [-n, 0, n])
        for (const oy of [-n, 0, n]) {
          const x = X + ox,
            y = Y + oy;
          if (x + r < 0 || x - r > n || y + r < 0 || y - r > n) continue;
          const gr = g.createRadialGradient(x, y, 0, x, y, r);
          gr.addColorStop(0, 'rgba(110,92,58,.25)');
          gr.addColorStop(1, 'rgba(110,92,58,0)');
          g.fillStyle = gr;
          g.fillRect(0, 0, n, n);
        }
    }
  }, 256);
  gt.wrapS = gt.wrapT = THREE.RepeatWrapping;
  gt.repeat.set((WORLD * 1.12) / 260, (WORLD * 1.12) / 260);
  M.gt = gt;
  const mk = (geo, mat, cap) => {
    const m = new THREE.InstancedMesh(geo, mat, cap);
    m.frustumCulled = false;
    m.castShadow = true;
    m.receiveShadow = true;
    m.count = 0;
    state.scene.add(m);
    return m;
  };
  M.shV = new Map();
  M.ob = {};
  // bullets
  // shells: baked shading (lit from above, darker underneath, small highlight) so they read as balls, not flat discs
  {
    const bg = new THREE.IcosahedronGeometry(1, 2),
      bp = bg.attributes.position,
      bc = new Float32Array(bp.count * 3),
      n = new THREE.Vector3(),
      L = new THREE.Vector3(0.35, 0.85, 0.4).normalize();
    for (let i = 0; i < bp.count; i++) {
      n.fromBufferAttribute(bp, i).normalize();
      const d = n.dot(L),
        v = set.shell3d === false ? 1 : Math.min(1.25, 0.5 + 0.5 * Math.max(0, d * 0.6 + 0.4) + (d > 0.9 ? 0.35 : 0));
      bc[i * 3] = bc[i * 3 + 1] = bc[i * 3 + 2] = v;
    }
    // corners that share a place are one corner: 92 instead of 540 for every shot in the air
    const ball = weldGeo(
      [
        ['position', bp.array, 3],
        ['color', bc, 3],
      ],
      bp.count,
    );
    const bm = new THREE.MeshBasicMaterial({color: '#fff', vertexColors: !styleOn()});
    if (styleOn()) {
      // painted: a hot, pale heart in a rim of the full colour, in two clear steps. Reads as fire from any side
      bm.onBeforeCompile = s => {
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vBn;varying vec3 vBv;')
          .replace(
            '#include <fog_vertex>',
            '#include <fog_vertex>\nvBn=position;vBv=cameraPosition-(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;',
          );
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBn;varying vec3 vBv;').replace(
          '#include <color_fragment>',
          `#include <color_fragment>
            float bf=dot(normalize(vBn),normalize(vBv));
            vec3 hot=mix(diffuseColor.rgb,vec3(1.,.95,.74),.82);
            diffuseColor.rgb=mix(diffuseColor.rgb*.72,diffuseColor.rgb*1.12,smoothstep(.3,.46,bf));
            diffuseColor.rgb=mix(diffuseColor.rgb,hot,smoothstep(.76,.86,bf));`,
        );
      };
      bm.customProgramCacheKey = () => 'artShot';
    }
    M.bul = mk(ball, bm, 1400);
  }
  M.bul.castShadow = false;
  M.trap = mk(new THREE.ConeGeometry(1.2, 1, 3), lam('#fff'), 500);
  // tracer streaks behind every shot, so fire reads clearly from a low third-person view
  M.trc = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1).translate(-0.5, 0, 0),
    new THREE.MeshBasicMaterial({
      color: '#fff',
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
    1400,
  );
  if (fineOn()) M.trc.material = streakMat();
  M.trc.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(1400 * 3).fill(1), 3);
  M.trc.frustumCulled = false;
  M.trc.count = 0;
  M.trc.renderOrder = 4;
  state.scene.add(M.trc);
  for (const m of [M.bul, M.trap])
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3).fill(1), 3);
  // tread marks
  M.mark = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({color: '#3d3826', transparent: true, opacity: 0.3, depthWrite: false}),
    1700,
  );
  M.mark.frustumCulled = false;
  if (richOn()) {
    // when each mark was made, and how many links it shows
    M.markF = new THREE.InstancedBufferAttribute(new Float32Array(1700 * 2), 2);
    M.markF.setUsage(THREE.DynamicDrawUsage);
    M.mark.geometry.setAttribute('mark', M.markF);
    const m = M.mark.material;
    m.opacity = 0.42;
    M.markT = {value: 0};
    m.onBeforeCompile = (s: any) => {
      s.uniforms.markT = M.markT;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float markT;attribute vec2 mark;varying vec4 vMark;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nfloat left=1.-(markT-mark.x)/8.;vMark=vec4(uv,min(1.,left*1.6),mark.y);transformed*=step(.001,left);',
        );
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMark;').replace(
        '#include <opaque_fragment>',
        `float shape;
if(vMark.w>0.)shape=smoothstep(0.,.12,vMark.y)*smoothstep(1.,.88,vMark.y)*mix(.42,1.,step(.45,fract(vMark.x*vMark.w)));
else shape=smoothstep(1.,.35,length(vMark.xy*2.-1.));
diffuseColor.a*=vMark.z*shape;
#include <opaque_fragment>`,
      );
    };
    m.customProgramCacheKey = () => 'mark';
  }
  M.mark.count = 0;
  state.scene.add(M.mark);
  // fx pools
  M.pop = [];
  M.ring = [];
  M.shock = [];
  {
    const tg = new THREE.CylinderGeometry(1, 0.93, 0.09, 40, 1, true).translate(0, 0.045, 0);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide}));
      m.visible = false;
      state.scene.add(m);
      M.shock.push(m);
    }
  }
  const ico = new THREE.IcosahedronGeometry(1, 1),
    rg = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2);
  for (let i = 0; i < 50; i++) {
    const m = new THREE.Mesh(ico, new THREE.MeshBasicMaterial({transparent: true, depthWrite: false}));
    m.visible = false;
    state.scene.add(m);
    M.pop.push(m);
  }
  for (let i = 0; i < 20; i++) {
    const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide}));
    m.visible = false;
    state.scene.add(m);
    M.ring.push(m);
  }
  // lightning: every bolt is six bright rods in a wider glow, all bolts are one picture call
  M.arc = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).rotateZ(Math.PI / 2),
    new THREE.MeshBasicMaterial({color: '#fff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}),
    ARCS * 12,
  );
  M.arc.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  M.arc.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(ARCS * 36).fill(1), 3);
  M.arc.instanceColor.setUsage(THREE.DynamicDrawUsage);
  M.arc.frustumCulled = false;
  M.arc.renderOrder = 4;
  M.arc.count = 0;
  state.scene.add(M.arc);
  M.bars = [];
  for (let i = 0; i < 30; i++) M.bars.push(mkBar());
  // light: additive glow pools on the ground for every shot, plus a turret searchlight
  const gtx = tex((g, n) => {
    const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.35, 'rgba(255,255,255,.45)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, n, n);
  }, 64);
  M.glow = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({map: gtx, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}),
    1800,
  );
  M.glow.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(1800 * 3), 3);
  M.glow.frustumCulled = false;
  M.glow.count = 0;
  M.glow.renderOrder = 2;
  state.scene.add(M.glow);
  M.head = new THREE.SpotLight('#ffe6bd', 0, 1700, 0.52, 0.55, 0.4);
  state.scene.add(M.head, M.head.target);
  M.sol = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 0.7, 1.7, 7).translate(0, 0.85, 0), lam('#7d7f55'), 80);
  M.solH = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 8, 6).translate(0, 2.05, 0), lam('#3c4429'), 80);
  M.solG = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.22, 0.22).translate(0.6, 1.25, 0.35), lam('#24261f'), 80);
  for (const m of [M.sol, M.solH, M.solG]) {
    m.castShadow = true;
    m.frustumCulled = false;
    m.count = 0;
    state.scene.add(m);
  }
  if (RF.on) {
    for (const m of [M.sol, M.solH, M.solG]) state.scene.remove(m);
    const I = new THREE.Matrix4();
    M.solS = fastSet(
      'guard',
      () => [M.sol, M.solH, M.solG].map(m => ({geometry: m.geometry, material: m.material, matrix: I})),
      128,
      false,
    );
    // special ops: black kit, plate carrier, helmet with green night-vision goggles, a longer rifle
    const part = (geometry: THREE.BufferGeometry, material: THREE.Material) => ({geometry, material, matrix: I});
    M.opsS = fastSet(
      'ops',
      () => [
        part(new THREE.CylinderGeometry(0.5, 0.66, 1.7, 7).translate(0, 0.85, 0), lam('#23272a')),
        part(new THREE.BoxGeometry(0.62, 0.7, 0.98).translate(0.14, 1.22, 0), lam('#3b4236')),
        part(new THREE.BoxGeometry(0.34, 0.62, 0.7).translate(-0.52, 1.2, 0), lam('#2e332c')),
        part(new THREE.SphereGeometry(0.5, 8, 6).translate(0, 2.05, 0), lam('#1b1e20')),
        part(new THREE.CylinderGeometry(0.55, 0.57, 0.2, 9).translate(-0.02, 2.24, 0), lam('#14171a')),
        part(new THREE.BoxGeometry(1.75, 0.17, 0.17).translate(0.74, 1.3, 0.38), lam('#0f1112')),
        part(new THREE.BoxGeometry(0.34, 0.16, 0.12).translate(0.66, 1.46, 0.38), lam('#0f1112')),
        part(
          new THREE.CylinderGeometry(0.13, 0.13, 0.26, 7).rotateZ(Math.PI / 2).translate(0.52, 2.12, 0.17),
          new THREE.MeshBasicMaterial({color: '#6dff8a'}),
        ),
        part(
          new THREE.CylinderGeometry(0.13, 0.13, 0.26, 7).rotateZ(Math.PI / 2).translate(0.52, 2.12, -0.17),
          new THREE.MeshBasicMaterial({color: '#6dff8a'}),
        ),
      ],
      64,
      false,
    );
    M.men = (richOn() ? trooperSets : soldierSets)([128, 64, 48, 48]);
    // a material of their own, so they can glow at night without everything else glowing too
    for (const e of M.men.flat()) if (!e.wk) for (const m of e.main) m.material = m.material.clone();
    M.chute = chuteSet();
    M.bigChute = bigChuteSet();
    M.myChute = myChuteSet();
    RF.root.children = [RF.sg, M.trap];
    // hidden effects don't need their positions worked out
    for (const m of [...M.pop, ...M.ring, ...M.shock]) m.updateMatrixWorld = LAZY;
    for (const m of [M.bul, M.trap, M.trc, M.mark, M.glow]) {
      m.matrixAutoUpdate = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
  }
  M.rt = new THREE.WebGLRenderTarget(2, 2, {minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter});
  initSoft();
  initFlashes();
  M.post = new THREE.ShaderMaterial({
    uniforms: {
      t: {value: M.rt.texture},
      time: {value: 0},
      /** how much of the drone's camera there is: lines, grain, colour fringes. None on the title screen */
      film: {value: 1},
      lift: {value: 1},
      res: {value: new THREE.Vector2(2, 2)},
      hurt: {value: new THREE.Vector2()},
      wob: {value: new THREE.Vector2(12, 0.0005)},
      soft: {value: 0},
      shade: {value: null},
      glow: {value: null},
      dep: {value: null},
      cam: {value: new THREE.Vector4(1, 2, 1, 1)},
      sunV: {value: new THREE.Vector3()},
      haze: {value: new THREE.Color()},
      hazeK: {value: new THREE.Vector3(1, 2, 0)},
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: styleOn() ? VHS_PAINT : VHS,
  });
  M.ps = new THREE.Scene();
  M.ps.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), M.post));
  M.pc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  onResize();
  if (GFX.soft) AQ.startAt(2);
}
