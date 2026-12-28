// Trails and kill effects: little pictures that fly up behind a tank that drives, and out of a tank that was destroyed. Which ones comes
// from the look of the tank (data/cosmetics.ts). They are only for the eye: nothing bumps into them and they hide nobody. Each is written
// down once, when it is born; the graphics card does the rest.
import * as THREE from 'three';
import {hyp} from '../core/math';
import {state} from '../core/state';
import {rad} from '../data/stats';
import {RF} from './fast';
import {M} from './engine';
import {Ring} from './sparks';

/** the pictures, in the order they stand on the sheet */
enum Pic {
  Bubble,
  Flake,
  Leaf,
  Note,
  Heart,
  Paper,
  Flame,
  Cash,
  Star,
  Coin,
  Feather,
  Ghost,
  Duck,
  Skull,
  Puff,
  Spark,
  Cloud,
  Sheet,
  Beer,
  Bat,
  Bolt,
  Poop,
  Slice,
  Fish,
}
/** the sheet: four next to each other, this many rows */
const ROWS = 6;
/** and what they can be dyed with: white, red, orange, yellow, green, blue, violet, pink */
const DYE = ['#ffffff', '#ee3b33', '#ff8d24', '#ffd23a', '#4fcf5c', '#3fa9ff', '#9a63f0', '#ff74b8'];
const N = 128;
function sheet(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = N * 4;
  c.height = N * ROWS;
  const g = c.getContext('2d')!;
  g.lineJoin = g.lineCap = 'round';
  const ink = 'rgba(20,18,24,.85)',
    // a shape with a dark outline
    both = (fill: string, w = 7) => {
      g.lineWidth = w;
      g.strokeStyle = ink;
      g.stroke();
      g.fillStyle = fill;
      g.fill();
    },
    ball = (x: number, y: number, r: number, q = 1) => {
      g.beginPath();
      g.ellipse(x, y, r, r * q, 0, 0, 7);
    },
    path = (d: string) => new Path2D(d),
    glow = (stops: [number, string][], r = 60) => {
      const q = g.createRadialGradient(0, 0, 0, 0, 0, r);
      for (const [a, s] of stops) q.addColorStop(a, s);
      g.fillStyle = q;
      g.fillRect(-64, -64, 128, 128);
    },
    solid = (p: Path2D, fill: string, w = 7) => {
      g.lineWidth = w;
      g.strokeStyle = ink;
      g.stroke(p);
      g.fillStyle = fill;
      g.fill(p);
    };
  const draw: Record<Pic, () => void> = {
    [Pic.Bubble]() {
      glow(
        [
          [0, 'rgba(190,235,255,.10)'],
          [0.72, 'rgba(170,225,255,.22)'],
          [0.86, 'rgba(235,250,255,.95)'],
          [0.93, 'rgba(200,240,255,.7)'],
          [1, 'rgba(200,240,255,0)'],
        ],
        52,
      );
      g.strokeStyle = 'rgba(255,255,255,.95)';
      g.lineWidth = 8;
      g.beginPath();
      g.arc(0, 0, 32, 3.6, 4.6);
      g.stroke();
    },
    [Pic.Flake]() {
      for (const [w, s] of [
        [17, 'rgba(50,110,160,.55)'],
        [9, '#ffffff'],
      ] as [number, string][]) {
        g.lineWidth = w;
        g.strokeStyle = s;
        for (let i = 0; i < 6; i++) {
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(0, -50);
          g.moveTo(-14, -42);
          g.lineTo(0, -28);
          g.lineTo(14, -42);
          g.stroke();
          g.rotate(Math.PI / 3);
        }
      }
    },
    [Pic.Leaf]() {
      solid(path('M0 -52 C34 -30 38 14 0 46 C-38 14 -34 -30 0 -52Z'), '#fff');
      g.strokeStyle = 'rgba(40,30,10,.5)';
      g.lineWidth = 5;
      g.stroke(path('M0 -34 L0 56 M0 -8 L18 -20 M0 -8 L-18 -20 M0 16 L18 4 M0 16 L-18 4'));
    },
    [Pic.Note]() {
      const p = path('M-14 -44 L38 -54 L38 26 L28 26 L28 -32 L-4 -26 L-4 40 L-14 40Z');
      ball(-20, 40, 17, 0.75);
      both('#fff');
      ball(22, 27, 17, 0.75);
      both('#fff');
      solid(p, '#fff');
      g.fillStyle = '#fff';
      ball(-20, 40, 15, 0.7);
      g.fill();
      ball(22, 27, 15, 0.7);
      g.fill();
    },
    [Pic.Heart]() {
      solid(path('M0 46 C-70 0 -48 -50 -18 -46 C-6 -44 0 -34 0 -28 C0 -34 6 -44 18 -46 C48 -50 70 0 0 46Z'), '#fff');
      g.strokeStyle = 'rgba(255,255,255,.95)';
      g.globalCompositeOperation = 'source-over';
    },
    [Pic.Paper]() {
      g.fillStyle = '#fff';
      g.fillRect(-36, -26, 72, 52);
      g.fillStyle = 'rgba(0,0,0,.16)';
      g.fillRect(-36, 8, 72, 18);
    },
    [Pic.Flame]() {
      const q = g.createLinearGradient(0, 54, 0, -54);
      q.addColorStop(0, '#fff6b8');
      q.addColorStop(0.4, '#ffc22e');
      q.addColorStop(0.75, '#ff6a16');
      q.addColorStop(1, 'rgba(230,40,10,.6)');
      g.fillStyle = q;
      g.shadowColor = '#ff7a1a';
      g.shadowBlur = 10;
      g.fill(
        path(
          'M0 -54 C10 -26 36 -14 36 18 C36 42 18 52 0 52 C-18 52 -36 42 -36 18 C-36 2 -22 -6 -18 -24 C-10 -18 -8 -10 -6 -4 C2 -18 2 -36 0 -54Z',
        ),
      );
      g.shadowBlur = 0;
      g.fillStyle = '#fffbe0';
      g.fill(path('M0 0 C8 14 16 22 14 34 C12 46 -12 46 -14 34 C-15 24 -4 14 0 0Z'));
    },
    [Pic.Cash]() {
      const p = new Path2D();
      p.rect(-54, -28, 108, 56);
      solid(p, '#6cb86a');
      g.strokeStyle = '#e6f5d6';
      g.lineWidth = 4;
      g.strokeRect(-45, -19, 90, 38);
      ball(0, 0, 14);
      g.fillStyle = '#e6f5d6';
      g.fill();
      g.fillStyle = '#2f7a3a';
      g.font = '900 25px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('$', 0, 2);
    },
    [Pic.Star]() {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * 6.2832 - Math.PI / 2,
          r = i % 2 ? 23 : 52;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      both('#fff');
    },
    [Pic.Coin]() {
      ball(0, 0, 48);
      both('#f3b322');
      ball(0, 0, 37);
      g.fillStyle = '#ffd95e';
      g.fill();
      g.fillStyle = '#b87a10';
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * 6.2832 - Math.PI / 2,
          r = i % 2 ? 11 : 25;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.fill();
    },
    [Pic.Feather]() {
      g.rotate(0.5);
      solid(
        path(
          'M6 -58 C30 -36 26 -16 22 -6 L10 -4 L20 2 C18 16 12 26 2 36 L-4 36 C-16 26 -20 14 -20 4 L-10 2 L-22 -8 C-24 -30 -14 -50 6 -58Z',
        ),
        '#fdfaf0',
        5,
      );
      g.strokeStyle = 'rgba(140,128,104,.9)';
      g.lineWidth = 4;
      g.stroke(path('M4 -44 C-2 -10 -2 20 -4 60'));
    },
    [Pic.Ghost]() {
      solid(path('M-36 50 L-36 -8 C-36 -66 36 -66 36 -8 L36 50 L24 38 L12 50 L0 38 L-12 50 L-24 38Z'), '#f4f7ff');
      g.fillStyle = '#20222c';
      for (const s of [-1, 1]) {
        ball(s * 14, -12, 7, 1.4);
        g.fill();
      }
      ball(0, 12, 8, 1.3);
      g.fill();
    },
    [Pic.Duck]() {
      solid(
        path(
          'M-52 6 C-44 14 -34 12 -24 6 C-10 0 4 0 8 -4 C-6 -22 2 -50 24 -50 C48 -50 54 -22 40 -8 C54 14 40 46 0 46 C-34 46 -54 32 -52 6Z',
        ),
        '#ffd22e',
      );
      solid(path('M46 -34 L62 -26 L46 -18Z'), '#ff8a1f', 5);
      ball(30, -32, 5.5);
      g.fillStyle = '#20222c';
      g.fill();
      g.strokeStyle = 'rgba(190,120,0,.8)';
      g.lineWidth = 5;
      g.stroke(path('M-22 20 C-6 34 14 30 20 14'));
    },
    [Pic.Skull]() {
      solid(path('M-24 48 L-24 28 C-62 12 -52 -52 0 -52 C52 -52 62 12 24 28 L24 48Z'), '#f6f2e4');
      g.fillStyle = '#20222c';
      for (const s of [-1, 1]) {
        ball(s * 19, -6, 13, 1.05);
        g.fill();
      }
      g.fill(path('M0 10 L8 24 L-8 24Z'));
      g.strokeStyle = '#20222c';
      g.lineWidth = 4;
      g.stroke(path('M-10 34 L-10 48 M0 34 L0 48 M10 34 L10 48'));
    },
    [Pic.Puff]: () =>
      glow([
        [0, 'rgba(255,255,255,.95)'],
        [0.5, 'rgba(255,255,255,.75)'],
        [1, 'rgba(255,255,255,0)'],
      ]),
    [Pic.Spark]: () =>
      glow([
        [0, '#ffffff'],
        [0.22, 'rgba(255,255,255,.95)'],
        [0.45, 'rgba(255,255,255,.35)'],
        [1, 'rgba(255,255,255,0)'],
      ]),
    [Pic.Cloud]() {
      // what it is made of is best left unsaid
      for (const [x, y, r] of [
        [-22, 10, 30],
        [18, 14, 32],
        [-2, -16, 34],
        [30, -8, 22],
        [-34, -10, 20],
      ]) {
        const q = g.createRadialGradient(x, y, 0, x, y, r);
        q.addColorStop(0, 'rgba(176,200,74,.85)');
        q.addColorStop(0.6, 'rgba(140,168,50,.55)');
        q.addColorStop(1, 'rgba(120,150,40,0)');
        g.fillStyle = q;
        g.fillRect(-64, -64, 128, 128);
      }
      g.strokeStyle = 'rgba(80,100,20,.75)';
      g.lineWidth = 5;
      for (const x of [-20, 2, 24]) g.stroke(path(`M${x} 24 C${x - 12} 10 ${x + 12} -4 ${x} -20`));
    },
    [Pic.Sheet]() {
      solid(path('M-34 -46 C-10 -54 14 -38 36 -46 L32 -2 C38 16 26 30 34 48 C12 40 -8 56 -32 46 C-26 24 -40 10 -34 -6Z'), '#fbf9f2', 5);
      g.strokeStyle = 'rgba(120,130,150,.6)';
      g.lineWidth = 3;
      g.setLineDash([7, 6]);
      g.stroke(path('M-35 0 C-12 8 12 -6 33 2'));
      g.setLineDash([]);
      for (const [x, y] of [
        [-14, -24],
        [14, -22],
        [-12, 26],
        [14, 24],
      ]) {
        ball(x, y, 4);
        g.fillStyle = 'rgba(120,150,200,.5)';
        g.fill();
      }
    },
    [Pic.Beer]() {
      g.lineWidth = 11;
      g.strokeStyle = ink;
      g.stroke(path('M20 -14 C50 -18 50 30 20 26'));
      g.lineWidth = 5;
      g.strokeStyle = '#eef6fa';
      g.stroke(path('M20 -14 C50 -18 50 30 20 26'));
      solid(path('M-32 -26 L24 -26 L20 50 L-28 50Z'), '#f4ae22');
      g.fillStyle = 'rgba(255,240,170,.75)';
      for (const x of [-18, -2, 13]) g.fillRect(x - 3, -10, 6, 48);
      solid(
        path(
          'M-38 -24 C-46 -44 -24 -52 -16 -44 C-8 -58 10 -56 14 -44 C28 -50 36 -34 28 -24 C24 -14 12 -24 6 -18 C0 -8 -8 -14 -12 -20 C-22 -14 -32 -16 -38 -24Z',
        ),
        '#fffdf4',
        5,
      );
    },
    [Pic.Bat]() {
      solid(
        path(
          'M0 -8 L-7 -22 L-12 -8 C-26 -26 -44 -26 -60 -16 C-50 -8 -48 2 -46 16 C-38 6 -28 6 -22 16 C-16 10 -8 14 0 30 C8 14 16 10 22 16 C28 6 38 6 46 16 C48 2 50 -8 60 -16 C44 -26 26 -26 12 -8 L7 -22Z',
        ),
        '#3d3350',
        4,
      );
      g.fillStyle = '#ffd23a';
      for (const s of [-1, 1]) {
        ball(s * 5, -2, 2.8);
        g.fill();
      }
    },
    [Pic.Bolt]() {
      g.shadowColor = '#7fd4ff';
      g.shadowBlur = 14;
      g.fillStyle = '#d8f4ff';
      g.fill(path('M14 -58 L-28 6 L-4 6 L-16 58 L30 -12 L6 -12Z'));
      g.shadowBlur = 0;
      g.fillStyle = '#ffffff';
      g.fill(path('M8 -40 L-16 2 L2 2 L-6 32 L18 -6 L0 -6Z'));
    },
    [Pic.Poop]() {
      solid(
        path(
          'M4 -56 C22 -46 22 -34 16 -26 C34 -24 36 -6 26 -2 C46 0 48 22 34 26 C52 30 48 50 30 50 L-30 50 C-48 50 -52 30 -34 26 C-48 22 -46 0 -26 -2 C-36 -8 -32 -26 -14 -26 C-2 -30 6 -40 4 -56Z',
        ),
        '#8a5426',
      );
      g.strokeStyle = 'rgba(60,32,10,.7)';
      g.lineWidth = 5;
      g.stroke(path('M-24 -2 C-8 6 12 4 24 -2 M-32 26 C-10 34 14 34 32 26'));
      for (const s of [-1, 1]) {
        ball(s * 12, 10, 8, 1.2);
        g.fillStyle = '#fff';
        g.fill();
        ball(s * 12, 12, 4);
        g.fillStyle = '#20222c';
        g.fill();
      }
    },
    [Pic.Slice]() {
      solid(path('M-46 -34 C-20 -52 20 -52 46 -34 L0 56Z'), '#f8c545');
      solid(path('M-50 -32 C-22 -60 22 -60 50 -32 C44 -22 38 -26 34 -28 C14 -40 -14 -40 -34 -28 C-38 -26 -44 -22 -50 -32Z'), '#c98236', 5);
      g.fillStyle = '#c8321f';
      for (const [x, y, r] of [
        [-14, -14, 10],
        [15, -8, 10],
        [0, 18, 9],
      ]) {
        ball(x, y, r);
        g.fill();
      }
    },
    [Pic.Fish]() {
      solid(path('M-54 -22 L-28 0 L-54 24 C-46 6 -46 -4 -54 -22Z'), '#4f8fae');
      solid(path('M-36 0 C-14 -34 32 -32 54 2 C32 34 -14 32 -36 0Z'), '#7fb8cf');
      g.strokeStyle = 'rgba(30,60,80,.6)';
      g.lineWidth = 4;
      g.stroke(path('M24 -20 C14 -8 14 10 24 22 M-6 -8 C-10 0 -10 4 -6 10 M8 -10 C4 0 4 4 8 12'));
      ball(38, -6, 6);
      g.fillStyle = '#fff';
      g.fill();
      ball(39, -6, 3.2);
      g.fillStyle = '#20222c';
      g.fill();
    },
  };
  for (let i = 0; i < 24; i++) {
    g.save();
    g.beginPath();
    g.rect((i % 4) * N, Math.floor(i / 4) * N, N, N);
    g.clip();
    g.translate((i % 4) * N + N / 2, Math.floor(i / 4) * N + N / 2);
    g.scale(0.94, 0.94);
    draw[i as Pic]();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.anisotropy = 2;
  return t;
}

const PC = {value: 0},
  /** how bright it is */
  PL = {value: 1};
let art: THREE.CanvasTexture;
/** a0: place and birth, a1: speed and life, a2: size, picture + 32 times the dye, what pulls it down, how it turns. `near`: this close to the camera it fades */
function ring(n: number, near: number): Ring {
  const g = new THREE.PlaneGeometry(1, 1);
  const r = new Ring(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {uT: PC, uL: PL, t: {value: (art ??= sheet())}, dye: {value: DYE.map(c => new THREE.Color(c))}},
      vertexShader: `attribute vec4 a0,a1,a2;uniform float uT,uL;uniform vec3 dye[8];varying vec2 vU;varying vec4 vC;
void main(){float t=uT-a0.w,a=t/max(a1.w,.001);vU=vec2(0.);vC=vec4(0.);
if(a<0.||a>1.||a1.w<.01){gl_Position=vec4(2.,2.,2.,1.);return;}
float pic=mod(a2.y,32.),e=(1.-exp(-2.2*t))/2.2,s=a2.w;
vec3 p=a0.xyz+a1.xyz*e;p.y-=a2.z*t*t*.5*(1.-.45*a);
// light things sway on their way
float li=pic<2.5||pic==10.||pic==16.||pic==17.||pic==19.?1.:.4;p.x+=sin(t*2.6+s*5.)*a2.x*.45*li*min(1.,t*2.);p.z+=cos(t*2.1+s*7.)*a2.x*.45*li*min(1.,t*2.);
vec2 q=position.xy;
// flat things flutter, the others lean this way and that
if(pic==5.||pic==7.||pic==9.||pic==2.||pic==17.)q.x*=max(.12,abs(cos(t*(3.+abs(s))+s)));
// bats flap
if(pic==19.)q.y*=.55+.55*abs(sin(t*11.+s*4.));
float w=pic==0.||pic==14.||pic==15.||pic==16.?s*.1:pic==3.||pic==4.||pic==6.||pic>10.5?.28*sin(t*3.+s*3.):s*t*.55+s;
q=vec2(q.x*cos(w)-q.y*sin(w),q.x*sin(w)+q.y*cos(w));
float k=smoothstep(0.,.09,a)*(pic==6.||pic==15.||pic==20.?1.-a*.8:pic==16.?.6+a*.9:1.-smoothstep(.72,1.,a)*.6);
vec4 mv=viewMatrix*vec4(p,1.);mv.xy+=q*a2.x*k;gl_Position=projectionMatrix*mv;
vU=(vec2(mod(pic,4.),floor(pic/4.))+vec2(uv.x,1.-uv.y)*.98+.01)*vec2(.25,${(1 / ROWS).toFixed(6)});
float lit=pic==6.||pic==14.||pic==15.||pic==20.?1.:uL;
vC=vec4(dye[int(a2.y/32.+.001)]*lit,(1.-smoothstep(.6,1.,a))*smoothstep(${near.toFixed(2)},${(near * 2.6).toFixed(2)},-mv.z));}`,
      fragmentShader:
        'uniform sampler2D t;varying vec2 vU;varying vec4 vC;void main(){vec4 c=texture2D(t,vU);float a=c.a*vC.a;if(a<.01)discard;gl_FragColor=vec4(c.rgb*vC.rgb,a);}',
    }),
    n,
    PC,
  );
  r.mesh.renderOrder = 6;
  return r;
}
let out: Ring | null = null,
  shop: Ring | null = null;
const world = () => (out ??= ring(900, 70)),
  some = (a: number, b: number) => a + Math.random() * (b - a),
  any = <T>(l: T[]) => l[(Math.random() * l.length) | 0];

type Put = (
  at: [number, number, number],
  v: [number, number, number],
  life: number,
  size: number,
  pic: Pic,
  dye: number,
  fall: number,
  late?: number,
) => void;
/** into the ring, with everything measured in tank radii */
const into =
  (r: Ring, R: number): Put =>
  (at, v, life, size, pic, dye, fall, late = 0) =>
    r.born(at, [v[0] * R, v[1] * R, v[2] * R], life, [size * R, pic + dye * 32, fall * R, some(-3, 3)], late);

/** how fast the air takes a trail along: hardly at all outside, but in the garage the tank stands still */
let wind = 0.5;
/** one piece of a trail. n: how many there were before, for what goes in turns. (x, y, z) in the scene: y is up. (bx, bz): backwards, (sx, sz) sideways */
function puffOf(kind: number, n: number, put: Put, x: number, y: number, z: number, R: number, bx: number, bz: number) {
  const s = some(-0.75, 0.75) * R,
    at: [number, number, number] = [x + bx * R * 1.15 - bz * s, y + some(0.15, 0.5) * R, z + bz * R * 1.15 + bx * s],
    v = (up: number, w = 0.5): [number, number, number] => [bx * wind + some(-w, w), up, bz * wind + some(-w, w)];
  switch (kind) {
    case 1:
      return put(at, v(some(0.7, 1.5)), some(1.3, 2.2), some(0.2, 0.48), Pic.Bubble, 0, -0.3);
    case 2:
      return put(at, v(some(0.9, 1.8)), some(1.3, 2.1), some(0.26, 0.42), Pic.Flake, 0, 0.7);
    case 3:
      return put(at, v(some(1.2, 2.2)), some(1.2, 2), some(0.3, 0.45), Pic.Leaf, any([1, 2, 2, 3, 4]), 1.5);
    case 4:
      return put(at, v(some(1.1, 1.8), 0.3), some(1.1, 1.7), some(0.36, 0.5), Pic.Note, [3, 5, 7, 4, 2][n % 5], -0.2);
    case 5:
      return put(at, v(some(0.9, 1.6), 0.3), some(1.1, 1.7), some(0.26, 0.46), Pic.Heart, any([1, 1, 7]), -0.3);
    case 6:
      for (let i = 0; i < 2; i++) put(at, v(some(1.8, 3.2), 1.1), some(1, 1.7), some(0.22, 0.36), Pic.Paper, 1 + ((n * 2 + i) % 7), 2.6);
      return;
    case 7:
      return put([at[0], y + 0.24 * R, at[2]], v(some(0.4, 1.1), 0.2), some(0.45, 0.8), some(0.45, 0.72), Pic.Flame, 0, -0.8);
    case 8:
      return put(at, v(some(1.2, 2.2)), some(1.2, 2), some(0.42, 0.56), Pic.Cash, 0, 1.5);
    case 9:
      put(at, v(some(0.7, 1.7)), some(0.9, 1.6), some(0.26, 0.46), Pic.Star, any([3, 3, 0, 5]), 0.5);
      return put([at[0], at[1] + some(0, 0.3) * R, at[2]], v(some(0.3, 0.9)), some(0.6, 1), some(0.12, 0.2), Pic.Spark, 3, 0);
    case 11:
      return put(at, v(some(0.3, 0.9), 0.35), some(1.4, 2.2), some(0.55, 0.9), Pic.Cloud, 0, -0.35);
    case 12:
      return put(at, v(some(1.1, 2), 0.6), some(1.5, 2.3), some(0.34, 0.5), Pic.Sheet, 0, 0.9);
    case 13:
      if (n % 2) return put(at, v(some(0.7, 1.3)), some(0.9, 1.5), some(0.16, 0.3), Pic.Bubble, 3, -0.4);
      return put(at, v(some(1.4, 2.4)), some(1.1, 1.8), some(0.42, 0.56), Pic.Beer, 0, 1.8);
    case 14:
      return put([at[0], at[1] + 0.3 * R, at[2]], v(some(0.8, 1.7), 1.2), some(1.5, 2.4), some(0.5, 0.75), Pic.Bat, 0, -0.5);
    case 15:
      put(at, v(some(0.2, 1), 0.6), some(0.22, 0.42), some(0.6, 1.05), Pic.Bolt, 0, 0);
      return put(at, v(some(0.6, 1.8), 1.4), some(0.3, 0.7), some(0.14, 0.26), Pic.Spark, 5, 1.5);
    default:
      // seven stripes side by side that stay in the air behind you
      for (let i = 0; i < 6; i++) {
        const w = (i - 2.5) * 0.22 * R;
        put(
          [x + bx * R * 1.2 - bz * w, y + 0.42 * R, z + bz * R * 1.2 + bx * w],
          [bx * (wind - 0.5), 0.1, bz * (wind - 0.5)],
          1.25,
          0.56,
          Pic.Puff,
          1 + i,
          0,
        );
      }
  }
}
/** and what a tank turns into */
function burstOf(kind: number, put: Put, x: number, y: number, z: number, R: number) {
  const many = (n: number, f: (a: number, i: number) => void) => {
      for (let i = 0; i < n; i++) f((i / n) * 6.2832 + some(-0.2, 0.2), i);
    },
    at = (): [number, number, number] => [x + some(-0.6, 0.6) * R, y + some(0.5, 1.2) * R, z + some(-0.6, 0.6) * R],
    v = (a: number, w: number, up: number): [number, number, number] => [Math.cos(a) * w, up, Math.sin(a) * w];
  switch (kind) {
    case 1:
      return many(56, (a, i) => put(at(), v(a, some(1, 5), some(4, 10)), some(1.6, 2.8), some(0.28, 0.46), Pic.Paper, 1 + (i % 7), 4));
    case 2:
      return many(20, a => put(at(), v(a, some(0.8, 3), some(2, 5)), some(1.4, 2.4), some(0.4, 0.85), Pic.Heart, any([1, 1, 7]), -0.2));
    case 3:
      return many(34, a => put(at(), v(a, some(1.5, 5), some(3, 7)), some(1.8, 3.2), some(0.4, 0.7), Pic.Feather, 0, 1.9));
    case 4:
      return many(34, a => put(at(), v(a, some(1, 4.5), some(6, 12)), some(1.2, 1.9), some(0.36, 0.52), Pic.Coin, 0, 11));
    case 5:
      return many(7, a => put(at(), v(a, some(0.6, 1.8), some(2.2, 4)), some(1.9, 2.8), some(0.9, 1.4), Pic.Ghost, 0, -0.6));
    case 6:
      return many(14, a => put(at(), v(a, some(1.5, 4.5), some(6, 11)), some(1.4, 2.1), some(0.7, 1.05), Pic.Duck, 0, 9));
    case 7:
      // three rockets go off above it, one after the other
      return [
        [0, 3.4, 0, 0, 1],
        [0.22, 4.6, 1.5, 0.9, 3],
        [0.42, 4, -1.4, -0.8, 5],
      ].forEach(([late, up, dx, dz, dye]) =>
        many(48, (a, i) => {
          const e = Math.asin(1 - (2 * (i + 0.5)) / 48),
            k = 6.5;
          put(
            [x + dx * R, y + up * R, z + dz * R],
            [Math.cos(a * 13) * Math.cos(e) * k, Math.sin(e) * k, Math.sin(a * 13) * Math.cos(e) * k],
            some(0.9, 1.35),
            i % 4 ? some(0.6, 0.95) : some(0.3, 0.45),
            i % 4 ? Pic.Spark : Pic.Star,
            i % 3 ? dye : 0,
            1.6,
            late,
          );
        }),
      );
    case 8:
      many(9, a => put(at(), v(a, some(0.8, 2.6), some(3, 6)), some(1.6, 2.4), some(0.7, 1.2), Pic.Skull, 0, 1));
      return many(12, a => put(at(), v(a, some(1, 3), some(1, 3)), some(0.6, 1), some(0.5, 0.8), Pic.Flame, 0, -1));
    case 9:
      return many(20, a => put(at(), v(a, some(1.2, 4.5), some(5, 10)), some(1.3, 2), some(0.55, 0.85), Pic.Fish, 0, 9));
    case 10:
      return many(22, a => put(at(), v(a, some(1.2, 4.5), some(4, 9)), some(1.5, 2.3), some(0.5, 0.8), Pic.Slice, 0, 5.5));
    case 11:
      many(8, a => put(at(), v(a, some(0.4, 1.6), some(0.8, 2)), some(1.4, 2.2), some(0.9, 1.4), Pic.Cloud, 0, -0.4));
      return many(18, a => put(at(), v(a, some(1.2, 4.5), some(6, 11)), some(1.4, 2.1), some(0.5, 0.95), Pic.Poop, 0, 9));
    case 12:
      // a flash, a ring along the ground, the stem and, later, the cap
      many(3, () => put([x, y + R, z], [0, 0, 0], 0.35, some(5, 7), Pic.Spark, 3, 0));
      many(22, a => put([x, y + 0.25 * R, z], v(a, some(4.5, 5.5), 0.2), some(0.9, 1.3), some(0.7, 1), Pic.Puff, 0, 0));
      many(16, (a, i) =>
        put([x, y + 0.3 * R, z], v(a, 0.35, 1.3 + i * 0.25), some(2, 2.8), some(0.9, 1.3), Pic.Puff, i % 3 ? 2 : 3, 0, i * 0.03),
      );
      many(26, (a, i) =>
        put(
          [x, y + 2.1 * R, z],
          v(a, i % 2 ? some(2.6, 3.4) : some(1, 2), some(0.9, 1.9)),
          some(2, 2.8),
          some(1.2, 1.7),
          Pic.Puff,
          [1, 2, 3, 2][i % 4],
          -0.1,
          0.4,
        ),
      );
      return many(14, a =>
        put([x, y + 2.3 * R, z], v(a, some(1.5, 3), some(0.4, 1.6)), some(0.8, 1.3), some(0.8, 1.2), Pic.Flame, 0, -0.6, 0.4),
      );
  }
}

const far = (x: number, y: number) => hyp(x - state.camera.position.x, y - state.camera.position.z);
/** every picture, for every tank that is drawn. m: its model */
export function trailTick(t: any, m: any) {
  const kind = t.look?.l;
  if (!kind) return;
  const R = rad(t),
    d = hyp(t.x - (m.lx ?? t.x), t.y - (m.ly ?? t.y));
  m.lx = t.x;
  m.ly = t.y;
  // (it was put somewhere else, or it hides, or it comes down on its parachute)
  if (d > R * 4 || t.dead || t.bush || t.drop || state.paused || far(t.x, t.y) > 1500) return;
  m.ld = (m.ld || 0) + d;
  const step = R * (kind === 10 ? 0.3 : kind === 7 || kind === 15 ? 0.42 : 0.62);
  if (m.ld < step) return;
  const n = Math.min(3, Math.floor(m.ld / step)),
    h = hyp(t.vx, t.vy) || 1,
    bx = -t.vx / h,
    bz = -t.vy / h,
    put = into(world(), R);
  m.ld %= step;
  for (let i = 0; i < n; i++) {
    const k = i * step;
    puffOf(kind, (m.ln = (m.ln || 0) + 1), put, t.x + bx * k, t.z || 0, t.y + bz * k, R, bx, bz);
  }
}
/** src has destroyed the tank o */
export function killBurst(o: any, src: any) {
  const kind = src?.look?.x;
  if (kind && src !== o && state.camera && far(o.x, o.y) < 2600) burstOf(kind, into(world(), rad(o)), o.x, o.z || 0, o.y, rad(o));
}
/** in the garage: the scene is a tank wide */
export function shopTrail(n: number, kind: number, x: number, z: number, bx: number, bz: number) {
  if (!shop) return;
  wind = 3.4;
  puffOf(kind, n, into(shop, 1), x, 0, z, 1, bx, bz);
  wind = 0.5;
}
export const shopBurst = (kind: number) => shop && burstOf(kind, into(shop, 1), 0, 0, 0, 1);
export function shopParty(sc: THREE.Scene, dt: number, light = 1) {
  if (!shop) sc.add((shop = ring(420, 0.4)).mesh);
  PC.value += dt;
  PL.value = light;
  shop.mesh.visible = PC.value < shop.end;
}
export const shopClear = () => shop?.clear();
/** every picture */
export function partyTick(dt: number) {
  const warm = RF.warm > 0;
  if (warm) world();
  if (!out) return;
  if (!state.paused) PC.value += Math.min(0.05, dt);
  if (PC.value > 900 && PC.value > out.end) {
    PC.value = 0;
    out.clear();
    shop?.clear();
  }
  PL.value = 1 - 0.5 * (M.night || 0);
  if (out.mesh.parent !== state.scene) state.scene.add(out.mesh);
  out.mesh.visible = warm || PC.value < out.end;
}

/** for the buttons in the garage: a few of its pictures, dyed. `l` a trail, `x` a kill effect */
export function partyPic(cv: HTMLCanvasElement, s: 'l' | 'x', kind: number) {
  const W = (cv.width = 352),
    H = (cv.height = 264),
    c = cv.getContext('2d')!,
    one = document.createElement('canvas'),
    o = one.getContext('2d')!,
    pic = (p: Pic, dye: number, x: number, y: number, r: number, a = 0) => {
      one.width = one.height = N;
      o.drawImage((art ??= sheet()).image as HTMLCanvasElement, (p % 4) * N, Math.floor(p / 4) * N, N, N, 0, 0, N, N);
      if (dye) {
        o.globalCompositeOperation = 'multiply';
        o.fillStyle = DYE[dye];
        o.fillRect(0, 0, N, N);
        o.globalCompositeOperation = 'destination-in';
        o.drawImage(art.image as HTMLCanvasElement, (p % 4) * N, Math.floor(p / 4) * N, N, N, 0, 0, N, N);
      }
      c.save();
      c.translate(x * W, y * H);
      c.rotate(a);
      c.drawImage(one, -r / 2, -r / 2, r, r);
      c.restore();
    };
  if (s === 'l' && kind === 10) {
    for (let x = 0; x < 26; x++)
      for (let i = 0; i < 6; i++) pic(Pic.Puff, 1 + i, 0.14 + x * 0.029, 0.62 - Math.sin(x * 0.12) * 0.26 + (i - 2.5) * 0.09, 46);
    return;
  }
  if (s === 'x' && kind === 7) {
    for (const [x, y, dye, r] of [
      [0.36, 0.4, 1, 88],
      [0.7, 0.34, 3, 70],
      [0.6, 0.72, 5, 58],
    ])
      for (let i = 0; i < 22; i++) {
        const a = i * 2.4,
          q = r * (0.45 + 0.55 * ((i * 0.37) % 1));
        pic(i % 5 ? Pic.Spark : Pic.Star, i % 3 ? dye : 0, x + (Math.cos(a) * q) / W, y + (Math.sin(a) * q) / H, i % 5 ? 34 : 24);
      }
    return;
  }
  if (s === 'x' && kind === 12) {
    for (let i = 0; i < 9; i++) pic(Pic.Puff, i % 2 ? 2 : 3, 0.5 + Math.sin(i * 2) * 0.02, 0.86 - i * 0.05, 74 - i * 3);
    for (let i = 0; i < 9; i++) pic(Pic.Puff, 0, 0.18 + i * 0.08, 0.88 + Math.abs(i - 4) * -0.008, 58);
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4,
        q = Math.sqrt(i / 22);
      pic(Pic.Puff, [1, 2, 3, 2][i % 4], 0.5 + Math.cos(a) * q * 0.25, 0.3 + Math.sin(a) * q * 0.17, 92);
    }
    return;
  }
  const trail: [Pic, number[]][] = [
      [Pic.Bubble, [0]],
      [Pic.Flake, [0]],
      [Pic.Leaf, [2, 1, 4]],
      [Pic.Note, [3, 5, 7]],
      [Pic.Heart, [1, 7]],
      [Pic.Paper, [1, 3, 5, 4, 7, 2]],
      [Pic.Flame, [0]],
      [Pic.Cash, [0]],
      [Pic.Star, [3, 0, 5]],
      [Pic.Puff, [0]], // (the rainbow, above)
      [Pic.Cloud, [0]],
      [Pic.Sheet, [0]],
      [Pic.Beer, [0]],
      [Pic.Bat, [0]],
      [Pic.Bolt, [0]],
    ],
    burst: [Pic, number[]][] = [
      [Pic.Paper, [1, 3, 5, 4, 7, 2]],
      [Pic.Heart, [1, 7]],
      [Pic.Feather, [0]],
      [Pic.Coin, [0]],
      [Pic.Ghost, [0]],
      [Pic.Duck, [0]],
      [Pic.Star, [0]],
      [Pic.Skull, [0]],
      [Pic.Fish, [0]],
      [Pic.Slice, [0]],
      [Pic.Poop, [0]],
    ],
    [p, dyes] = (s === 'l' ? trail : burst)[kind - 1],
    big = [Pic.Ghost, Pic.Duck, Pic.Skull, Pic.Fish, Pic.Slice, Pic.Poop, Pic.Beer, Pic.Cloud, Pic.Bat].includes(p),
    n = big ? 5 : p === Pic.Paper ? 16 : 7;
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1),
      flat = p === Pic.Paper || p === Pic.Leaf || p === Pic.Cash || p === Pic.Feather,
      tilt = Math.sin(i * 2.3) * (flat ? 1.1 : 0.25);
    // a trail goes up from the left, a burst goes everywhere
    if (s === 'l')
      pic(p, dyes[i % dyes.length], 0.14 + k * 0.7, 0.72 - k * 0.42 + Math.sin(i * 2.6) * 0.15, (p === Pic.Paper ? 44 : 60) + k * 40, tilt);
    else {
      const a = i * 2.4 + 0.4,
        q = Math.sqrt((i + 0.4) / n) * 0.4;
      pic(p, dyes[i % dyes.length], 0.5 + Math.cos(a) * q, 0.5 + Math.sin(a) * q * 0.95, big ? 112 : p === Pic.Paper ? 50 : 78, tilt);
    }
  }
}
