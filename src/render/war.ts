// Red vs Blue and Four-Way War, on the ground: each team's side in its colour, with a bright line round it. The ground itself is painted, by the graphics
// card, in the same place where it gets its earth and grass. So it lies on every slope and vanishes behind whatever stands in front of it:
// walls, houses, hills. (Circles that are laid on top shine through walls, or sink into the slope.) The sum is inSide() in core/war.ts.
// And over the main base the flag of whoever holds it.
import * as THREE from 'three';
import {WORLD} from '../core/math';
import {NOBODY, TEAMS, WAR, WB, openTo, teamOwn} from '../core/war';
import {HQ} from '../core/hq';
import {CTF} from '../core/ctf';
import {drawFlags} from './flags';
import {state} from '../core/state';
import {flagOf} from '../data/cosmetics';
import {myTeam} from '../net/core';
import {flagColor, holds} from '../sim/hold';
import {MAIN, hqOf} from '../sim/war';
import {HIGH, LOW, MID, TOP} from '../world/fortress';
import {topZ} from '../world/height';
import {M} from './engine';
import {flagCloth, flagTex} from './posts';
import {ready} from './ready';

const U = {
  warOn: {value: 0},
  /** which way the first side lies, which of them is yours (counted round the island from there), and how much of the line is left at night */
  warA: {value: new THREE.Vector3()},
  /** the angle from one side to the next, how wide and how deep they are */
  warK: {value: new THREE.Vector3(Math.PI, 0.5, 2600)},
  /** if the sides are round pieces of ground: how far out, and how big. With flags: where each one's stand is */
  warR: {value: new THREE.Vector3()},
  warF: {value: [0, 0, 0, 0].map(() => new THREE.Vector2(1e6, 1e6))},
  /** the control points: how far somebody is with taking each (x), whether it can be taken now (y), and in which colour */
  warQ: {value: [0, 0, 0, 0].map(() => new THREE.Vector2())},
  warP: {value: [0, 0, 0, 0].map(() => new THREE.Color())},
  /** the coast: its size and its three waves */
  warI: {value: new THREE.Vector4()},
  /** the colours of the sides, round the island */
  warC: {value: [0, 0, 0, 0].map(() => new THREE.Color())},
  warT: {value: 0},
};
const f = (n: number) => n.toFixed(5);
/** for everything the ground is made of. `m` may already have a shader of its own */
export function sidePaint(m: THREE.Material) {
  const was = m.onBeforeCompile,
    key = m.customProgramCacheKey?.call(m) ?? '';
  m.onBeforeCompile = (s, r) => {
    was?.call(m, s, r);
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWar;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvWar=position.xz-${f(WORLD / 2)};`);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vWar;uniform float warOn,warT;uniform vec3 warA,warK,warC[4];uniform vec4 warI;uniform vec3 warR,warP[4];uniform vec2 warF[4],warQ[4];
// how far inside a side this is, and which one (z)
vec2 warSide(){
	float d=length(vWar)+1.,a=atan(vWar.y,vWar.x),r=mod(a-warA.x+warK.x*.5,${f(Math.PI * 2)}),t=min(floor(r/warK.x),3.);
	if(warR.y>0.){float h=warA.x+t*warK.x;return vec2(warR.y-length(vWar-warR.x*vec2(cos(h),sin(h))),t);}
	float q=abs(r-(t+.5)*warK.x)/warK.y;
	if(q>=1.)return vec2((1.-q)*warK.y*d-1.,t);
	float c=warI.x*(1.+.1*sin(3.*a+warI.y)+.06*sin(5.*a+warI.z)+.035*sin(9.*a+warI.w));
	float k=sqrt(1.-q*q*q*q),g=2.*warK.z/warK.y*q*q*q/max(k,.05)/d;
	return vec2((warK.z*k-(c-d))/sqrt(1.+g*g),t);
}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `if(warOn>.5){
	vec2 ws=warSide();
	float wd=ws.x,wf=fwidth(vWar.x)+fwidth(vWar.y);
	if(wd>-40.){
		vec3 wc=warC[int(ws.y)];
		float foe=min(1.,abs(ws.y-warA.y)),
			w=max(15.,wf*1.3),
			line=smoothstep(w+wf+2.,w,abs(wd-w)),
			fill=smoothstep(0.,6.,wd)*(.5+.18*exp(-max(wd,0.)/210.)),
			// another team's is a warning: stripes along the edge
			st=foe*smoothstep(0.,6.,wd)*smoothstep(300.,120.,wd)*smoothstep(-.1,.1,sin((vWar.x+vWar.y)*.045))*.2;
		line*=(.82+.12*sin(warT*2.2))*warA.z;
		// dyed, not covered: light and shadow, grass and tracks stay as they are
		float lum=dot(outgoingLight,vec3(.3,.55,.15));
		outgoingLight=mix(outgoingLight,wc*(min(lum,.62)*1.8+.05),min(.95,fill+st*1.6));
		outgoingLight=mix(outgoingLight,wc*1.25+.06,line);
	}
	if(warR.z>0.){
		int i=int(ws.y);
		float fd=length(vWar-warF[i]),fw=wf+1.5;
		vec3 fc=warC[i];
		float beat=warQ[i].y>.5?.6+.4*sin(warT*5.):.82+.12*sin(warT*2.2);
		float in_=smoothstep(warR.z+fw,warR.z-fw,fd),ring=smoothstep(9.+fw,9.,abs(fd-warR.z+9.))*beat*warA.z;
		// whoever takes it spreads out from the middle
		float fr=sqrt(warQ[i].x)*warR.z;
		if(warQ[i].x>0.&&fd<fr)fc=warP[i];
		outgoingLight=mix(outgoingLight,fc*(min(dot(outgoingLight,vec3(.3,.55,.15)),.62)*1.8+.05),in_*.5);
		outgoingLight=mix(outgoingLight,fc*1.25+.06,ring);
	}
}
#include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => key + 'side';
}

// ---------- the platform of the main base ----------
/** Painted like the sides: a fill and a bright line, purple while it is nobody's, then in the colour of the team. Whoever is taking it spreads
 *  out from the middle. The platform is flat, so here a thin sheet on top does it, hidden by everything that stands in front of it */
const Z = {zoneA: {value: new THREE.Color()}, zoneB: {value: new THREE.Color()}, zoneK: {value: 0}, zoneN: {value: 1}, warT: U.warT};
let sheets: THREE.Group | null = null;
function buildZone() {
  const m = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -8,
  });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, Z);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vZone;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone=position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vZone;uniform vec3 zoneA,zoneB;uniform float zoneK,zoneN,warT;')
      .replace(
        '#include <opaque_fragment>',
        `float zr=max(abs(vZone.x),abs(vZone.y)),zw=fwidth(zr)+.5,zq=sqrt(zoneK)*${f(MID)};
float zin=zoneK>0.?smoothstep(zq+zw,zq-zw,zr):0.,
	line=smoothstep(${f(MID - 46)}-zw,${f(MID - 46)}+zw,zr),
	edge=zoneK>0.?smoothstep(14.+zw,14.-zw,abs(zr-zq)):0.;
vec3 zc=mix(zoneA,zoneB,zin);
outgoingLight=mix(zc*.8,zc*1.2+.06,max(line,edge))*zoneN;
diffuseColor.a=max(max(.42+.12*smoothstep(${f(MID * 0.6)},${f(MID)},zr),line*(.82+.1*sin(warT*2.2))),edge*.9);
#include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'zone';
  ready(m);
  const flat = (w: number, y: number, hole = 0) => {
    const s = new THREE.Shape(
      [
        [-w, -w],
        [w, -w],
        [w, w],
        [-w, w],
      ].map(([a, b]) => new THREE.Vector2(a, b)),
    );
    if (hole)
      s.holes.push(
        new THREE.Path(
          [
            [-hole, -hole],
            [-hole, hole],
            [hole, hole],
            [hole, -hole],
          ].map(([a, b]) => new THREE.Vector2(a, b)),
        ),
      );
    const o = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, y, 0), m);
    o.renderOrder = 1;
    return o;
  };
  sheets = new THREE.Group();
  sheets.add(flat(MID, LOW + 1.8, TOP), flat(TOP, HIGH + 1.8));
}
function drawZone() {
  if (!sheets) buildZone();
  const h = holds.get(MAIN);
  if (sheets!.parent !== state.scene) state.scene.add(sheets!);
  sheets!.position.set(WORLD / 2, 0, WORLD / 2);
  Z.zoneA.value.set((TEAMS[teamOwn(h?.own ?? 0)] ?? NOBODY).ground);
  Z.zoneK.value = h && h.by && h.k > 0 ? h.k : 0;
  if (Z.zoneK.value) Z.zoneB.value.set((TEAMS[teamOwn(h!.by)] ?? NOBODY).ground);
  Z.zoneN.value = 1 - 0.62 * (M.night || 0);
}

const POLE = 330;
let flag: THREE.Group | null = null,
  cloth: THREE.Mesh,
  wasOn = false;
function buildFlag() {
  flag = new THREE.Group();
  const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(4, 6, POLE, 8).translate(0, POLE / 2, 0),
      new THREE.MeshLambertMaterial({color: '#9aa09a'}),
    ),
    ball = new THREE.Mesh(new THREE.SphereGeometry(10, 10, 8).translate(0, POLE + 6, 0), new THREE.MeshLambertMaterial({color: '#d9b23a'}));
  pole.castShadow = true;
  cloth = flagCloth();
  cloth.scale.setScalar(2.1);
  flag.add(pole, ball, cloth);
}
/** every frame, before the picture is drawn */
export function drawWar(dt: number) {
  drawFlags(dt);
  U.warOn.value = WAR.on ? 1 : 0;
  if (WAR.on !== wasOn) {
    wasOn = WAR.on;
    if (!WAR.on) return void (flag?.removeFromParent(), sheets?.removeFromParent());
  }
  if (!WAR.on) return;
  const {radius, ph} = state.ISL;
  U.warI.value.set(radius, ph[0], ph[1], ph[2]);
  // (planWar puts them round the island at equal distances)
  const round = [...WAR.teams].sort((a, b) => WAR.at[a] - WAR.at[b]);
  // (taken over: in the colour of whoever did it)
  round.forEach((t, i) => U.warC.value[i].set(TEAMS[WAR.lost[t] || t]!.ground));
  U.warK.value.set((Math.PI * 2) / round.length, WB.wide, WB.deep);
  U.warA.value.set(WAR.at[round[0]], round.indexOf(myTeam()), 1 - 0.6 * (M.night || 0));
  U.warR.value.set(WB.out, WB.round, WB.round ? CTF.stand : HQ.on ? HQ.ring : 0);
  round.forEach((t, i) => {
    const s = CTF.flags.find(q => q.team === t);
    if (s) U.warF.value[i].set(s.hx - WORLD / 2, s.hy - WORLD / 2);
    const p = HQ.on ? hqOf(t) : undefined;
    if (!p) return;
    const h = holds.get(p.i);
    U.warF.value[i].set(p.x - WORLD / 2, p.y - WORLD / 2);
    U.warQ.value[i].set(h?.by && h.k > 0 ? h.k : 0, !WAR.lost[t] && openTo().some(o => o !== t) ? 1 : 0);
    if (h?.by && h.k > 0) U.warP.value[i].set((TEAMS[teamOwn(h.by)] ?? NOBODY).ground);
  });
  U.warT.value = (U.warT.value + dt) % 1000;
  if (!flag) buildFlag();
  drawZone();
  const C = WORLD / 2,
    h = holds.get(MAIN),
    k = h?.k ?? 0,
    up = k < 0.5 ? 1 - k * 2 : k * 2 - 1,
    who = k < 0.5 ? (h?.own ?? 0) : h!.by,
    m = cloth.material as THREE.MeshLambertMaterial;
  if (flag!.parent !== state.scene) state.scene.add(flag);
  flag!.position.set(C, topZ(C, C), C);
  flag!.visible = Math.abs(state.camera.position.x - C) + Math.abs(state.camera.position.z - C) < 14000;
  if (!flag!.visible) return;
  m.color.set(flagColor(who));
  if (m.map !== flagTex(flagOf(who))) m.map = flagTex(flagOf(who));
  cloth.position.y = 60 + (POLE - 130) * up;
  const a = cloth.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i);
    a.setZ(i, Math.sin(x * 0.085 - U.warT.value * 5) * x * 0.11);
  }
  a.needsUpdate = true;
  cloth.rotation.y = 0.5 + 0.12 * Math.sin(U.warT.value * 0.7);
}
