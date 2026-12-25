// The water of the lakes: one flat sheet each, a little wider than the lake, so the banks cut it off where they rise out of it. It takes
// its light, haze and waves from the sea. Light at the shore, dark where it is too deep to wade, ice along the edge in the snow.
import * as THREE from 'three';
import {ready} from './ready';
import {styleOn} from '../core/artStyle';
import {hyp} from '../core/math';
import {state} from '../core/state';
import {rad} from '../data/stats';
import {groundZ} from '../world/height';
import {type Lake, lakeAt, lakes} from '../world/land';
import {M} from './engine';
import {MIR, MIRROR} from './mirror';

const ROUND = 64;
/** near the shore, half way, in the middle */
const TONES: Record<string, [string, string, string]> = {
  beach: ['#7fe0cf', '#2fa3b0', '#0f5578'],
  plains: ['#8fcfb4', '#3b8f9c', '#154c66'],
  jungle: ['#86b98a', '#33786c', '#123f47'],
  tundra: ['#bfe6ef', '#4c9dbd', '#17486f'],
};
const VERT = `attribute float off;varying float s;varying vec3 vW;
void main(){s=off;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
/** wk: tanks in the water: place, how fast they go, how big they are */
const HEAD = 'uniform float time,night;uniform vec4 haze;uniform vec3 near,mid,deep;uniform vec4 wk[4];varying float s;varying vec3 vW;\n',
  WAKE = `float ring(vec4 w){if(w.w<=0.)return 0.;float d=distance(vW.xz,w.xy),r=w.w;
 float a=smoothstep(r*1.5,r*1.05,d)*smoothstep(r*.7,r*.95,d)*(.35+.65*w.z);
 float q=(d-r)/(r*3.);if(q>0.&&q<1.)a+=smoothstep(.55,1.,sin(d*.14-time*7.))*(1.-q)*(1.-q)*w.z*.8;return a;}
`,
  PLAIN =
    HEAD +
    WAKE +
    `void main(){float i=max(0.,-s);vec3 c=mix(near,mid,smoothstep(0.,170.,i));c=mix(c,deep,smoothstep(120.,520.,i));
 float w=sin(vW.x*.012+time*.9)*sin(vW.z*.014-time*.7);c+=vec3(.07)*smoothstep(.8,1.,w);
 float f=smoothstep(14.,3.,abs(i-9.-5.*sin(time*.9+vW.x*.01)));for(int k=0;k<4;k++)f=max(f,ring(wk[k]));
 c=mix(c,vec3(.95,1.,1.),clamp(f,0.,1.)*.7);c*=1.-.72*night;
 float hz=haze.w*smoothstep(500.,2100.,distance(vW,cameraPosition));gl_FragColor=vec4(mix(c,haze.rgb,hz),mix(mix(.5,.94,smoothstep(0.,130.,i)),1.,hz));}`,
  PAINTED =
    `#ifdef MIRR\n${MIRROR}\n#endif\n` +
    `uniform vec3 fogC,sun,topC;uniform vec2 fogR;uniform sampler2D paintT;\n` +
    HEAD +
    WAKE +
    `void main(){
 float i=max(0.,-s);
 vec2 u=vW.xz*.0019;
 vec4 q=texture2D(paintT,u*vec2(1.,1.6)+vec2(time*.004,time*.003));
 #ifdef ARTLITE
 vec4 r=q.gbra;
 #else
 vec4 r=texture2D(paintT,u.yx*1.9-vec2(time*.0035,time*.005));
 #endif
 float sw=(q.r+r.r)*.5-.5,bl=(q.b+r.b)*.5-.5;
 vec3 c=mix(near,mid,smoothstep(0.,170.,i+bl*60.));
 c=mix(c,deep,smoothstep(120.,520.,i+bl*140.));
 c*=1.+sw*.6;
 vec3 v=normalize(cameraPosition-vW);
 #ifdef MIRR
 c*=1.-.74*night;
 c=mirrored(c,vW,vec2(sw,bl),fogC,topC,.9);
 float dark=1.-.74*night;
 #else
 float fr=pow(1.-clamp(v.y,0.,1.),4.),dark=1.;
 c=mix(c,mix(topC,fogC,.55),fr*.6);
 #endif
 vec3 n=normalize(vec3(sw*.9,1.,bl*.9));float g=pow(max(dot(reflect(-v,n),sun),0.),90.);
 c+=vec3(1.,.9,.7)*smoothstep(.25,.6,g)*.5*(1.-night);
 float e=(q.r-.5)*26.+(r.g-.5)*10.;
 #ifdef ICE
 // sheets of ice, broken up towards the middle
 float ic=smoothstep(.02,.06,(q.b-.5)*.8+(r.r-.5)*.5+.16-i*.0011);
 c=mix(c,vec3(.86,.94,.98)*(1.+sw*.5)*dark,ic*.92);
 float f=0.,al=ic;
 #else
 float f=smoothstep(8.,2.,abs(i-7.+e*.4-4.*sin(time*.8))),al=0.;
 float w=fract(time*.06+.1*sin(vW.x*.006)+.1*sin(vW.z*.007));f=max(f*.8,smoothstep(6.,1.,abs(i-(62.-56.*w)+e))*sin(w*3.14159)*.55);
 #endif
 for(int k=0;k<4;k++)f=max(f,ring(wk[k])*(.75+sw*2.));
 c=mix(c,vec3(.95,1.,.99)*dark,clamp(f,0.,1.));
 #ifndef MIRR
 c*=1.-.74*night;
 #endif
 float dist=distance(vW,cameraPosition),hz=max(haze.w*smoothstep(500.,2100.,dist),smoothstep(fogR.x*1.1,fogR.y*1.25,dist)*.9);
 gl_FragColor=vec4(mix(c,fogC,hz),mix(max(mix(.5,.95,smoothstep(0.,150.,i)),max(al,f)*.95),1.,hz));
}`;
const mats: Record<string, THREE.ShaderMaterial> = {},
  wakes = {value: [0, 1, 2, 3].map(() => new THREE.Vector4())};
function water(bio: string): THREE.ShaderMaterial {
  if (!mats[bio]) {
    const sea = M.isl.water.material,
      t = (TONES[bio] ?? TONES.beach).map(c => ({value: new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace)}));
    mats[bio] = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      // (the sea's own numbers, not copies: whatever changes there changes here)
      uniforms: {near: t[0], mid: t[1], deep: t[2], wk: wakes},
      defines: {...sea.defines, ...(bio === 'tundra' ? {ICE: 1} : {})},
      vertexShader: VERT,
      fragmentShader: styleOn() ? PAINTED : PLAIN,
    });
  }
  const m = mats[bio],
    sea = M.isl.water.material.uniforms;
  for (const k of ['time', 'night', 'haze', 'fogC', 'fogR', 'sun', 'topC', 'paintT', ...Object.keys(MIR)])
    if (sea[k]) m.uniforms[k] = sea[k];
  return m;
}
function sheet(l: Lake): THREE.Mesh {
  const rings = [30, 0, -26, -70, -l.shelf, -l.shelf - 150, -l.shelf - 340].filter(s => l.R * 0.7 + s > 60),
    n = rings.length,
    P = new Float32Array((n * ROUND + 1) * 3),
    S = new Float32Array(n * ROUND + 1),
    X: number[] = [];
  for (let k = 0; k < ROUND; k++) {
    const a = (k / ROUND) * Math.PI * 2;
    let q = 1;
    for (const [m, h, p] of l.w) q += h * Math.sin(m * a + p);
    rings.forEach((s, j) => {
      const o = j * ROUND + k,
        d = l.R * q + s;
      P[o * 3] = l.x + Math.cos(a) * d;
      P[o * 3 + 1] = l.z;
      P[o * 3 + 2] = l.y + Math.sin(a) * d;
      S[o] = s;
      const e = j * ROUND + ((k + 1) % ROUND);
      if (j + 1 < n) X.push(o, o + ROUND, e, e, o + ROUND, e + ROUND);
      else X.push(o, n * ROUND, e);
    });
  }
  P.set([l.x, l.z, l.y], n * ROUND * 3);
  S[n * ROUND] = -l.R;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('off', new THREE.BufferAttribute(S, 1));
  g.setIndex(X);
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, water(l.bio));
  m.renderOrder = 1;
  m.matrixAutoUpdate = false;
  return m;
}
let group: THREE.Group | null = null;
/** a new island */
export function buildLakes() {
  if (group) {
    group.removeFromParent();
    for (const m of group.children as THREE.Mesh[]) m.geometry.dispose();
  }
  group = new THREE.Group();
  const seen = new Set<unknown>();
  for (const l of lakes) {
    const m = sheet(l);
    group.add(m);
    if (!seen.has(m.material)) ready(new THREE.Mesh(m.geometry, m.material));
    seen.add(m.material);
  }
  state.scene.add(group);
}
/** every picture: the tanks nearest to the camera that are wading, and lakes past the haze stay undrawn */
export function lakeTick() {
  if (!group) return;
  const c = state.camera.position,
    far = (state.scene.fog as THREE.Fog).far + 200;
  for (const m of group.children as THREE.Mesh[]) {
    const s = m.geometry.boundingSphere!;
    m.visible = hyp(s.center.x - c.x, s.center.z - c.z) < far + s.radius;
  }
  let n = 0;
  const w = wakes.value;
  if (lakes.length)
    for (const t of state.tanks) {
      if (n > 3) break;
      if (t.dead || Math.abs(t.x - c.x) > 1600 || Math.abs(t.y - c.z) > 1600) continue;
      const l = lakeAt(t.x, t.y, 30);
      if (!l || (t.z || 0) > l.z - 2) continue;
      w[n++].set(t.x, t.y, Math.min(1, hyp(t.vx, t.vy) / 120), rad(t) * Math.min(1, 0.6 + (l.z - groundZ(t.x, t.y)) / 60));
    }
  for (; n < 4; n++) w[n].w = 0;
}
