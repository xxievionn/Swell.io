// The title screen is footage: what a military drone filmed of your tank, on a tape that has been through a lot. On top of the picture come
// the marks of the camera, and the tape is damaged: its lines shiver, a band of noise wanders through, the foot of the picture tears, and
// every few seconds it skips: it stands still, falls to pieces and jumps on.
// The order of the faults is the one of a real recorder (tape wave, crease, head switching noise, colours that smear sideways), after 0b5vr's
// VCR shader. The game itself has its own, quieter camera (engine.ts, VHS): nothing in here touches that one.
import * as THREE from 'three';
import {hyp, rnd} from '../core/math';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {rad} from '../data/stats';
import {DEATH, scrapping} from '../game/death';
import {scrapWord} from '../ui/scrap';
import {HERO} from './hero';

const FRAG = `precision highp float;
uniform sampler2D t,hud;uniform float time,roll,tear,seed,snow,grey,k;uniform vec2 res;varying vec2 vUv;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 yiq(vec3 c){return vec3(dot(c,vec3(.299,.587,.114)),dot(c,vec3(.596,-.274,-.322)),dot(c,vec3(.211,-.523,.312)));}
vec3 rgb(vec3 y){return vec3(y.x+.956*y.y+.621*y.z,y.x-.272*y.y-.647*y.z,y.x-1.106*y.y+1.703*y.z);}
vec3 at(vec2 u){vec2 q=clamp(u,.001,.999);vec4 m=texture2D(hud,q);vec3 c=texture2D(t,q).rgb;return mix(c,m.rgb/max(m.a,.001),m.a*.92);}
void main(){
 vec2 cc=vUv-.5;float d=dot(cc,cc);
 vec2 uv=.5+cc*(1.+.085*d*k)*(1.-.028*k);
 float ln=floor(uv.y*400.),f30=floor(time*30.),f12=floor(time*12.);
 // the tape is stretched: every line shivers, and the top leans over
 uv.x+=((h(vec2(ln,f30))-.5)*.0007+sin(uv.y*9.+time*1.7)*.0008)*k;
 uv.x+=.022*k*exp((uv.y-1.)*26.)*sin(time*1.3+uv.y*40.);
 // a crease wanders up through the picture
 float cy=fract(time*.047)*1.4-.2,cr=k*smoothstep(.055,0.,abs(uv.y-cy));
 uv.x+=cr*(h(vec2(ln,f30+3.))-.42)*.045;
 // a fault: the picture rolls, whole strips slide away, squares land in the wrong place
 uv.y=fract(uv.y+roll);
 float st=floor(uv.y*15.+h(vec2(seed,2.))*9.);
 uv.x+=tear*(h(vec2(st,seed))-.5)*.42*step(.5,h(vec2(st,seed+7.)));
 vec2 mb=floor(uv*vec2(32.,18.));
 if(h(mb+seed)<tear*.13)uv+=(vec2(h(mb+seed+1.),h(mb+seed+2.))-.5)*vec2(.22,.1);
 // where the heads change over
 float hs=k*(1.-smoothstep(.018*k,.03*k,uv.y+.006*h(vec2(f12,1.))));
 uv.x+=hs*(.05+.09*h(vec2(ln,f30)));
 // sharp in brightness, smeared in colour, and the colour comes late
 float w=1.6/res.x+.0007;
 vec3 a=yiq(at(uv)),b=yiq(at(uv-vec2(w,0.))),e=yiq(at(uv+vec2(w,0.)));
 vec3 g=yiq(at(uv-vec2(.0045*k,0.))),i=yiq(at(uv-vec2(.0085,.001)*k));
 float y=a.x*.62+(b.x+e.x)*.19;y+=(a.x-(b.x+e.x)*.5)*.55;y=mix(a.x,y,k);
 vec2 q=(a.yz+b.yz+g.yz*1.6+i.yz*1.4)/5.;
 // half of the colour is gone, what is left leans to the green of an old sensor
 vec3 c=rgb(vec3(y,q*(1.-.14*k)));
 c=mix(c,vec3(y)*vec3(.86,1.08,.92),.2*k);
 c=(c-.5)*(1.+.16*k)+.5+vec3(.004,.014,.008)*k;
 // you were destroyed: nearly all colour goes, only what the camera wrote keeps its own
 c=mix(c,vec3(y)*vec3(.95,1.03,.98)*1.04-.03,grey*(1.-texture2D(hud,clamp(uv,.001,.999)).a));
 // the crease and the foot are full of snow, and pieces of the coating are missing
 float n=h(floor(vUv*vec2(res.x*.33,400.))+f30*7.);
 c+=(cr*.75+hs*.6)*pow(n,7.)*1.1+cr*.035;
 float dl=h(vec2(ln,f30*1.7)),dx=h(vec2(ln+5.,f30));
 if(dl>.9972-snow*.02)c+=smoothstep(.0,.004,uv.x-dx)*(1.-smoothstep(.02,.16,uv.x-dx))*(.55+.45*n)*k;
 c+=(h(floor(vUv*res*.75)+fract(time)*91.)-.5)*(.085*k+.22*snow);
 // lines of the monitor, a slow beat of the mains, dark corners
 c*=1.-.08*k*(1.-sin(vUv.y*res.y*2.0944));
 c*=1.+k*(.04*smoothstep(.35,.65,fract(vUv.y*.8-time*.11))*(1.-smoothstep(.65,.95,fract(vUv.y*.8-time*.11)))-.025);
 c*=1.-d*1.25*k;
 vec2 ed=abs(cc)*2.-(1.-k)*.1;c*=(1.-smoothstep(.985,1.,ed.x))*(1.-smoothstep(.985,1.,ed.y));
 gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;

let rt: THREE.WebGLRenderTarget | null = null,
  mat: THREE.ShaderMaterial,
  scene: THREE.Scene,
  hudC: HTMLCanvasElement,
  hudT: THREE.CanvasTexture,
  drawn = 0,
  /** when the next skip begins, and how the one that is on goes */
  next = 0,
  fault: {at: number; hold: number; end: number; roll: number} | null = null,
  jumps = 0,
  /** what the marks were last drawn for */
  was = '';
const size = new THREE.Vector2(),
  V = new THREE.Vector3(),
  still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function build() {
  rt = new THREE.WebGLRenderTarget(2, 2, {minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false});
  hudC = document.createElement('canvas');
  hudT = new THREE.CanvasTexture(hudC);
  hudT.minFilter = THREE.LinearFilter;
  hudT.generateMipmaps = false;
  mat = new THREE.ShaderMaterial({
    uniforms: {
      t: {value: rt.texture},
      hud: {value: hudT},
      time: {value: 0},
      roll: {value: 0},
      tear: {value: 0},
      seed: {value: 0},
      snow: {value: 0},
      grey: {value: 0},
      k: {value: 1},
      res: {value: new THREE.Vector2(2, 2)},
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: FRAG,
  });
  scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  next = performance.now() / 1000 + 2.5;
}
const two = (n: number) => String(Math.floor(n)).padStart(2, '0');
/** hours, minutes, seconds and pictures, like on a recorder */
export const code = (s: number) => `${two(s / 3600)}:${two((s / 60) % 60)}:${two(s % 60)}:${two((s * 25) % 25)}`;

/** an empty sheet for what is written into the picture, and its four corners */
function sheet(): [CanvasRenderingContext2D, number, number, number, number] {
  const W = Math.round(Math.min(1280, state.W)),
    H = Math.round((W * state.H) / state.W);
  if (hudC.width !== W || hudC.height !== H) {
    hudC.width = W;
    hudC.height = H;
    hudT.dispose();
  }
  const c = hudC.getContext('2d')!,
    k = Math.max(0.72, Math.min(1.4, H / 640)),
    m = 26 * k;
  c.clearRect(0, 0, W, H);
  c.strokeStyle = c.fillStyle = INK;
  c.lineWidth = 2 * k;
  c.textBaseline = 'alphabetic';
  for (const [x, y, sx, sy] of [
    [m, m, 1, 1],
    [W - m, m, -1, 1],
    [m, H - m, 1, -1],
    [W - m, H - m, -1, -1],
  ])
    path(c, [
      [x, y + sy * 40 * k],
      [x, y],
      [x + sx * 40 * k, y],
    ]);
  return [c, W, H, k, m];
}
const INK = 'rgba(226,240,222,.92)',
  path = (c: CanvasRenderingContext2D, l: [number, number][]) => {
    c.beginPath();
    for (const [x, y] of l) c.lineTo(x, y);
    c.stroke();
  };
/** you were destroyed: the recording stops, and says so */
function lastWords() {
  const [c, W, H, k, m] = sheet();
  if (!scrapping()) return;
  c.font = `600 ${Math.round(19 * k)}px "Barlow Condensed",sans-serif`;
  c.textAlign = 'left';
  c.fillText(`SLOW  ${code(state.now)}`, m + 14 * k, m + 26 * k);
  if (DEATH.t % 0.8 < 0.5) {
    c.textAlign = 'right';
    c.fillText('SIGNAL LOST', W - m - 14 * k, m + 26 * k);
  }
  scrapWord(c, W, H);
}
/** what the drone's camera writes into its picture. It is part of the tape, so it tears with it */
function marks(t: number) {
  const [c, W, H, k, m] = sheet(),
    wide = document.body.classList.contains('wide'),
    P = HERO.t,
    font = (px: number) => (c.font = `600 ${Math.round(px * k)}px "Barlow Condensed",sans-serif`);
  // the box that follows the tank
  V.set(P.x, P.z + rad(P) * 0.9, P.y).project(state.camera);
  const x = ((V.x + 1) / 2) * W,
    y = ((1 - V.y) / 2) * H,
    s = ((rad(P) * 1.75) / hyp(state.camera.position.x - P.x, state.camera.position.z - P.y)) * (H / 0.728),
    b = s * 0.24;
  if (V.z < 1) {
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      path(c, [
        [x + sx * s * 1.2, y + sy * (s * 0.86 - b)],
        [x + sx * s * 1.2, y + sy * s * 0.86],
        [x + sx * (s * 1.2 - b), y + sy * s * 0.86],
      ]);
    if (wide) {
      font(19);
      c.textAlign = 'left';
      c.fillText(`TRK 01  ${CL[P.cls].n.toUpperCase()}`, x - s * 1.2, y - s * 0.86 - 10 * k);
      c.textAlign = 'right';
      c.fillText(
        `RNG ${Math.round(hyp(state.camera.position.x - P.x, state.camera.position.z - P.y) / 10)} M`,
        x + s * 1.2,
        y - s * 0.86 - 10 * k,
      );
    }
  }
  if (!wide) return;
  // in the free part above: what it is, and that it is a recording
  c.textAlign = 'center';
  const mid = W * 0.52;
  font(22);
  c.fillText(`PLAY  ${code(t + 4517)}  SP`, mid, m + 24 * k);
  font(17);
  const hd = (((HERO.look * 180) / Math.PI + 90 + 2 * Math.sin(t * 0.3)) % 360) + 360;
  c.fillText(
    `UAV-07  HDG ${String(Math.round(hd) % 360).padStart(3, '0')}  ALT ${490 + Math.round(3 * Math.sin(t))} M  IR`,
    mid,
    m + 46 * k,
  );
  if (t % 1.4 < 0.8) {
    c.fillStyle = '#ff5a4a';
    c.beginPath();
    c.arc(mid - 118 * k, m + 17 * k, 6 * k, 0, 7);
    c.fill();
    c.fillStyle = INK;
  }
  c.textAlign = 'right';
  const sig = fault ? 4 : 31 + Math.round(9 * Math.sin(t * 0.7) + 4 * Math.sin(t * 3.1)),
    rx = W - m - 14 * k,
    ry = H * 0.62;
  font(19);
  [
    `GRID ${String(Math.round(P.x / 10)).padStart(4, '0')} ${String(Math.round(P.y / 10)).padStart(4, '0')}`,
    `LINK ${String(sig).padStart(2, '0')}%`,
    `TAPE 03  ERR ${String(212 + jumps * 7).padStart(4, '0')}`,
  ].forEach((q, i) => c.fillText(q, rx, ry + i * 24 * k));
  for (let i = 0; i < 6; i++) {
    c.globalAlpha = i * 17 < sig ? 1 : 0.28;
    c.fillRect(rx - 118 * k + i * 6 * k, ry + (22 - i * 2) * k, 4 * k, (3 + i * 2) * k);
  }
  c.globalAlpha = 1;
  if (fault && t % 0.3 < 0.2) {
    font(44);
    c.textAlign = 'center';
    c.fillText(jumps % 2 ? 'SIGNAL LOST' : 'TRACKING', W * 0.7, H * 0.3);
  }
}
/** a skip right now: it hangs, tears for `len` seconds, and may roll */
export function tapeFault(hold: number, len: number, roll: number) {
  if (still()) return;
  fault = {at: performance.now() / 1000, hold, end: performance.now() / 1000 + hold + len, roll};
  next = 1e9;
}
/** draws the picture as it would come off that tape. `draw` paints the clean one into whatever is the target right now. `dead`: it is not
 *  the title screen, you were destroyed. Then nothing skips by itself, only when told to. `k`: how worn the tape is. Below 1 it only plays, a
 *  little worn: no skips, no marks (the garage, where you have to see your colours) */
export function tapeShow(draw: () => void, cam: THREE.Camera, dead = false, k = 1) {
  if (!rt) build();
  const r = state.renderer,
    u = mat.uniforms,
    t = performance.now() / 1000,
    calm = k < 1,
    now = calm ? 'calm' : dead ? 'dead' : 'title';
  if (calm) unhang();
  u.k.value = k;
  r.getDrawingBufferSize(size);
  if (rt!.width !== size.x || rt!.height !== size.y) {
    rt!.setSize(size.x, size.y);
    if (!dead) fault = null;
  }
  u.res.value.set((state.W * Math.min(720, state.H)) / state.H, Math.min(720, state.H));
  if (!dead && next > t + 60 && !still()) next = t + 3;
  if (!fault && t > next && !dead && !calm) {
    if (still()) next = t + 1e6;
    else {
      const hold = rnd(0.12, 0.34);
      fault = {at: t, hold, end: t + hold + rnd(0.12, 0.45), roll: Math.random() < 0.55 ? rnd(-0.5, 0.5) : 0};
      jumps++;
      document.body.classList.add('skip');
    }
  } else if (fault && t > fault.end) {
    // often a second one follows at once
    next = dead ? 1e9 : t + (Math.random() < 0.3 ? rnd(0.15, 0.5) : rnd(3.5, 9));
    fault = null;
    document.body.classList.remove('skip');
  }
  const s = fault ? (t - fault.at) / (fault.end - fault.at) : 0;
  u.tear.value = fault ? 0.35 + 0.65 * Math.sin(Math.min(1, s) * 3.14) : 0;
  u.roll.value = fault && t - fault.at > fault.hold ? fault.roll * (1 - s) : 0;
  u.snow.value = fault ? 0.6 : 0;
  u.seed.value = fault ? Math.floor(t * 14) % 97 : 0;
  u.time.value = t % 1000;
  u.grey.value = dead && scrapping() ? 0.86 * Math.min(1, (DEATH.t - 0.4) / 0.35) : 0;
  // while it hangs, the picture stands still. (Not before it has one of its own: SCRAPPED begins with a hang, and what was in there still was
  //  the title screen, for the blink of an eye)
  if (now !== was || !fault || t - fault.at > fault.hold) {
    r.setRenderTarget(rt);
    draw();
    // (the word lands and keeps growing: that has to be smooth)
    if (t - drawn > (dead ? 0.015 : 0.08) || t < drawn || now !== was) {
      // (nothing is written on a calm one, so once is enough)
      if (!calm || now !== was) {
        calm ? hudC.getContext('2d')!.clearRect(0, 0, hudC.width, hudC.height) : dead ? lastWords() : marks(t);
        hudT.needsUpdate = true;
      }
      drawn = t;
      was = now;
    }
  }
  r.setRenderTarget(null);
  r.render(scene, cam);
}
/** the title screen is gone, or the scene of your end. What is in there now belongs to nothing that comes after it */
export function tapeEnd() {
  was = '';
  unhang();
}
function unhang() {
  if (!fault) return;
  fault = null;
  document.body.classList.remove('skip');
}
