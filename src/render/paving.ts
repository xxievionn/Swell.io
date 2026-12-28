// The streets of the towns up close, with extra detail: joints between the slabs, cobbles, cracked and patched asphalt, worn road paint,
// kerbs, manholes, drains, arrows. All of it is painted on the one flat mesh towns.ts makes, so it adds no draw call. And what hangs over the
// streets from wall to wall: lamps, bunting, washing, cables. (High enough for a tank to pass under; only for the eye)
import * as THREE from 'three';
import {type Town, lotAt} from '../world/towns';
import {hash} from '../world/shape';
import {fineOn} from './fine';

// what a colour of the paving is made of
const SLAB = 0,
  ASPHALT = 1,
  PAINTED = 2,
  LAWN = 3,
  COBBLE = 4,
  PLATE = 5,
  METAL = 6;
const MADE: Record<string, number> = {
  '#b8b2a2': SLAB,
  '#99937f': SLAB,
  '#d6cfba': SLAB,
  '#6b6c6b': ASPHALT,
  '#77736a': ASPHALT,
  '#5f605f': ASPHALT,
  '#6a665e': ASPHALT,
  '#e9e2c8': PAINTED,
  '#d9d5c6': PAINTED,
  '#d8a935': PAINTED,
  '#7f9a4e': LAWN,
  '#8aa053': LAWN,
  '#c2ad87': COBBLE,
  '#9b8f7c': COBBLE,
  '#a9956f': COBBLE,
  '#8b806d': COBBLE,
  '#9a8e76': SLAB,
  '#a39680': PLATE,
};
export const madeOf = (col: string) => MADE[col] ?? METAL;
type Tri = (q: number[][], col: string, a?: number[]) => void;
type Strip = (x1: number, y1: number, x2: number, y2: number, w: number, col: string) => void;
type Disc = (x: number, y: number, r: number, col: string, n?: number) => void;

/** kerbs, covers, arrows and repairs, over the plain streets */
export function streetBits(t: Town, tri: Tri, strip: Strip, disc: Disc) {
  if (!fineOn()) return;
  const half = t.kind === 'iron' ? 150 : 115,
    tar = t.kind === 'iron' ? '#6a665e' : '#5f605f';
  t.lines.forEach(([x1, y1, x2, y2], i) => {
    // (the way into the military post in the middle stays plain)
    if (t.post && Math.hypot(x2 - t.x, y2 - t.y) < 300) return;
    const l = Math.hypot(x2 - x1, y2 - y1) || 1,
      dx = (x2 - x1) / l,
      dy = (y2 - y1) / l,
      R = (n: number) => hash(i, t.i, n),
      // a spot k along the street, m to its side
      at = (k: number, m: number): [number, number] => [x1 + dx * k - dy * m, y1 + dy * k + dx * m],
      bar = (k0: number, k1: number, m: number, w: number, col: string) => strip(...at(k0, m), ...at(k1, m), w, col),
      cover = (k: number, m: number, r: number) => {
        const [x, y] = at(k, m);
        disc(x, y, r + 2.4, '#4a4a48', 16);
        disc(x, y, r, '#7d7a72', 16);
        for (let q = -2; q <= 2; q++)
          bar(k - Math.sqrt(1 - (q / 3) ** 2) * r * 0.86, k + Math.sqrt(1 - (q / 3) ** 2) * r * 0.86, m + (q * r) / 3, 1.8, '#5b5953');
      },
      drain = (k: number, m: number) => {
        bar(k - 14, k + 14, m, 15, '#55534e');
        for (let q = -2; q <= 2; q++) bar(k + q * 5 - 1.2, k + q * 5 + 1.2, m, 11, '#23231f');
      };
    if (t.kind === 'old') {
      // a darker, damp channel down the middle, now and then a cover
      if (l > 300) bar(60, l - 60, 0, 12, '#8b806d');
      if (R(1) < 0.4) cover(l * (0.3 + 0.4 * R(2)), (R(3) - 0.5) * 110, 13);
      return;
    }
    const a = half + (t.kind === 'iron' ? 38 : 34);
    if (l < a * 2 + 60) return;
    // repairs in the asphalt, then everything on top of it
    for (let n = 0; n < 2; n++)
      if (R(10 + n) < 0.55) {
        const k = a + (l - a * 2) * R(12 + n),
          w = 34 + 60 * R(14 + n);
        bar(k, k + 60 + 130 * R(16 + n), (R(18 + n) - 0.5) * (half * 2 - w - 30), w, tar);
      }
    for (const m of [-1, 1]) {
      bar(a, l - a, m * (half + 3), 11, '#cdc7b6');
      bar(a, l - a, m * (half - 4), 4, '#4f4e4a');
      drain(a + 40 + (l - a * 2 - 80) * R(20 + m), m * (half - 13));
      // the edge line
      bar(a, l - a, m * (half - 24), 4, t.kind === 'iron' ? '#d8a935' : '#e9e2c8');
    }
    if (R(4) < 0.7) cover(a + 30 + (l - a * 2 - 60) * R(5), (R(6) < 0.5 ? -1 : 1) * (28 + 30 * R(7)), 14);
    // arrows on the lanes, before the crossing
    if (l > 700)
      for (const m of [-1, 1]) {
        const k = m > 0 ? l - 260 : 260,
          s = m * 58;
        bar(k, k + m * 44, s, 7, '#e9e2c8');
        const [ax, ay] = at(k + m * 66, s),
          [bx, by] = at(k + m * 42, s - 13),
          [cx, cy] = at(k + m * 42, s + 13);
        tri(
          [
            [ax, ay],
            [bx, by],
            [cx, cy],
          ],
          '#e9e2c8',
        );
      }
    // hatching where nobody should stand
    if (t.kind === 'iron' && R(8) < 0.5)
      for (let q = 0; q < 6; q++) {
        const k = l / 2 - 90 + q * 30;
        strip(...at(k, half - 32), ...at(k + 26, half - 66), 7, '#d8a935');
      }
  });
}
/** where each corner lies in the town's own plan, and what the ground is made of there */
export function paveAttr(t: Town, p: number[], kinds: number[]): THREE.BufferAttribute {
  const o = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i] - t.x,
      y = p[i + 2] - t.y;
    o[i] = x * t.c + y * t.s;
    o[i + 1] = y * t.c - x * t.s;
    o[i + 2] = kinds[i / 3];
  }
  return new THREE.BufferAttribute(o, 3);
}
export function paveShader(m: THREE.MeshLambertMaterial): THREE.MeshLambertMaterial {
  if (!fineOn()) return m;
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 pave;varying vec3 vPave;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPave=pave;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vPave;
float pvH( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * .1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
/** stones in rows, every other row shifted. x: how far inside its stone, y: a number of the stone's own */
vec2 pvStone( vec2 p, vec2 size ) {
	vec2 g = p / size; float r = floor( g.y ); g.x += .5 * mod( r, 2. );
	vec2 c = floor( g ), f = ( .5 - abs( g - c - .5 ) ) * size;
	return vec2( min( f.x, f.y ), pvH( c + 17. ) );
}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{
		// (after the painted strokes every surface gets)
		vec2 q = vPave.xy; float kd = vPave.z, px = max( fwidth( q.x ), fwidth( q.y ) ) + .0001;
		float near = art.w * ( 1. - smoothstep( 700., 2600., vViewPosition.z ) );
		if ( near > .01 ) {
			vec4 n1 = texture2D( paintT, q * .0041 ), n2 = texture2D( paintT, q * .021 );
			vec3 c = diffuseColor.rgb;
			if ( kd < .5 || kd > 4.5 && kd < 5.5 ) {
				// slabs: small ones on the pavement, big plates in the yards
				float big = step( 4., kd );
				vec2 st = pvStone( q, mix( vec2( 64., 48. ), vec2( 260., 230. ), big ) );
				float w = mix( 1.1, 2.2, big ), j = ( 1. - smoothstep( w, w + max( px, .5 ), st.x ) ) * min( 1., 2.4 * w / px );
				c *= 1. + ( st.y - .5 ) * mix( .2, .13, big );
				c *= 1. - .42 * j;
				c *= 1. - .22 * smoothstep( .58, .72, n1.b ) - big * .2 * smoothstep( .57, .66, texture2D( paintT, q * .0013 + .4 ).b );
				artH = -1.6 * j * near;
			} else if ( kd < 1.5 ) {
				// asphalt: gravel, long cracks, dark spots of oil
				float cr = abs( n1.b - .5 + ( n2.r - .5 ) * .1 ) / max( fwidth( n1.b ), .0015 );
				float ck = ( 1. - smoothstep( .5, 1.7, cr ) ) * smoothstep( .57, .64, texture2D( paintT, q * .0011 + .7 ).b ) * ( 1. - smoothstep( .9, 3.2, px ) );
				c *= 1. + ( texture2D( paintT, q * .075 ).g - .5 ) * .22 * ( 1. - smoothstep( 1., 5., px ) );
				c *= 1. - .42 * ck;
				c *= 1. - .3 * smoothstep( .66, .78, texture2D( paintT, q * .0063 + .2 ).b );
				artH = ( ( n2.g - .5 ) * .6 - ck * .8 ) * near * ( 1. - smoothstep( 1., 4., px ) );
			} else if ( kd < 2.5 ) {
				// road paint wears off
				c *= mix( 1., .56, smoothstep( .54, .64, n2.g * .5 + n1.r * .5 ) );
			} else if ( kd < 3.5 ) {
				float gr = texture2D( landT, q * .0062 ).g - .5;
				c *= 1. + gr * vec3( .55, .5, .4 );
				artH = gr * 3. * near;
			} else if ( kd < 4.5 ) {
				vec2 st = pvStone( q + ( n1.rg - .5 ) * 9., vec2( 21., 16. ) );
				float far = 1. - smoothstep( 1.2, 5., px ), j = 1. - smoothstep( .9, 2.6 + px, st.x );
				c *= 1. + ( ( st.y - .5 ) * .26 - .34 * j + .06 ) * far;
				c = mix( c, c * vec3( .78, .92, .62 ), smoothstep( .6, .74, n1.b ) * ( .35 + .65 * j ) * .7 );
				artH = min( st.x, 3. ) * .22 * near * ( 1. - smoothstep( .7, 2.2, px ) );
			} else artH = ( n2.g - .5 ) * near;
			diffuseColor.rgb = mix( diffuseColor.rgb, c, near );
		}
	}
	#include <normal_fragment_maps>`,
      );
  };
  m.customProgramCacheKey = () => 'pave';
  return m;
}

// ---------- over the streets ----------
let hangs: THREE.MeshLambertMaterial, glows: THREE.MeshBasicMaterial;
const FLAGS = ['#d9542f', '#f2c14a', '#3f8fa8', '#f4efe0', '#7fae4a'],
  CLOTH = ['#f4efe0', '#c9dbe6', '#e3a08a', '#8fb0c4', '#f0d9a0', '#b8c99a'];
/** everything that hangs over the streets of one town, as one mesh (and one more for what shines) */
export function overhead(t: Town): THREE.Group | null {
  if (!fineOn()) return null;
  hangs ??= new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide});
  glows ??= new THREE.MeshBasicMaterial({color: '#ffe9b8'});
  const P: number[] = [],
    K: number[] = [],
    L: number[] = [],
    c = new THREE.Color(),
    tri = (a: number[], b: number[], d: number[], col: string) => {
      P.push(...a, ...b, ...d);
      c.set(col);
      for (let i = 0; i < 3; i++) K.push(c.r, c.g, c.b);
    },
    quad = (a: number[], b: number[], d: number[], e: number[], col: string) => (tri(a, b, d, col), tri(a, d, e, col));
  /** the nearest wall that way, at least this high */
  const wall = (x: number, y: number, nx: number, ny: number, most: number, h: number) => {
    for (let d = 90; d < most; d += 12) {
      const l = lotAt(x + nx * d, y + ny * d);
      if (l) return l.h >= h && l.look !== 'stack' && l.look !== 'tank' ? {d: d - 4, h: l.h} : null;
    }
    return null;
  };
  const span = (x: number, y: number, dx: number, dy: number, n: number) => {
    const R = (k: number) => hash(n, t.i + 5, k),
      // across the street
      nx = -dy,
      ny = dx,
      a = wall(x, y, nx, ny, 330, 84),
      b = wall(x, y, -nx, -ny, 330, 84);
    if (!a || !b) return;
    const z = Math.min(a.h - 6, b.h - 6, 122 + 26 * R(1)),
      sag = 8 + (a.d + b.d) * 0.035,
      W = a.d + b.d,
      N = 14,
      at = (f: number, drop = 0, off = 0): number[] => {
        const m = a.d - f * W;
        return [x + nx * m + dx * off, z - sag * 4 * f * (1 - f) - drop, y + ny * m + dy * off];
      },
      cable = (off: number, w: number, col: string) => {
        for (let i = 0; i < N; i++) {
          const f = i / N,
            g = (i + 1) / N;
          quad(at(f, 0, off), at(g, 0, off), at(g, w, off), at(f, w, off), col);
          quad(at(f, w / 2, off - w / 2), at(g, w / 2, off - w / 2), at(g, w / 2, off + w / 2), at(f, w / 2, off + w / 2), col);
        }
      };
    const kind =
      t.kind === 'old'
        ? R(2) < 0.62
          ? 'flags'
          : 'wash'
        : t.kind === 'mid'
          ? R(2) < 0.7
            ? 'lamp'
            : 'cables'
          : R(2) < 0.5
            ? 'lamp'
            : 'cables';
    cable(0, 1.3, '#3a3a36');
    if (kind === 'flags') {
      const k = Math.floor(W / 15);
      for (let i = 0; i < k; i++) {
        const f = (i + 0.5) / k,
          h = 5 / W;
        tri(at(f - h), at(f + h), at(f, 12, 1.5 - 3 * hash(i, n)), FLAGS[(i + n) % FLAGS.length]);
      }
    } else if (kind === 'wash') {
      let f = 0.16;
      for (let i = 0; f < 0.84; i++) {
        const w = (12 + 16 * hash(i, n, 3)) / W,
          h = 14 + 14 * hash(i, n, 4),
          o = 3 * hash(i, n, 6) - 1.5;
        quad(at(f), at(f + w), at(f + w * 0.96, h, o), at(f + w * 0.04, h, o), CLOTH[Math.floor(hash(i, n, 5) * CLOTH.length)]);
        f += w + (4 + 14 * hash(i, n, 7)) / W;
      }
    } else if (kind === 'cables') {
      cable(9, 1.6, '#2e2e2c');
      cable(16, 1, '#4a4a44');
    } else {
      // a street lamp: a hood with a bright glass under it
      const m = at(0.5, 0),
        r = 10,
        y0 = m[1] - 5,
        y1 = m[1] - 13;
      for (let i = 0; i < 8; i++) {
        const p = (i / 8) * 6.2832,
          q = ((i + 1) / 8) * 6.2832,
          e = (s: number, u: number, y: number) => [m[0] + Math.cos(s) * u, y, m[2] + Math.sin(s) * u];
        tri([m[0], y0 + 5, m[2]], e(p, r, y1 + 3), e(q, r, y1 + 3), '#46504f');
        quad(e(p, r, y1 + 3), e(q, r, y1 + 3), e(q, r, y1), e(p, r, y1), '#39413f');
        L.push(m[0], y1 - 2.5, m[2], ...e(p, r * 0.8, y1), ...e(q, r * 0.8, y1));
      }
    }
  };
  t.lines.forEach(([x1, y1, x2, y2], i) => {
    const l = Math.hypot(x2 - x1, y2 - y1) || 1,
      dx = (x2 - x1) / l,
      dy = (y2 - y1) / l;
    for (const k of l > 600 ? [0.34, 0.66] : [0.5])
      if (hash(i, k * 100, 9) < 0.72) span(x1 + dx * l * k, y1 + dy * l * k, dx, dy, i * 3 + Math.round(k * 10));
  });
  const g = new THREE.Group();
  if (P.length) {
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    q.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
    q.computeVertexNormals();
    g.add(new THREE.Mesh(q, hangs));
  }
  if (L.length) {
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
    glows.side = THREE.DoubleSide;
    g.add(new THREE.Mesh(q, glows));
  }
  return g;
}
