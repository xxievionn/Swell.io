// The white clouds of an explosion in the open-air look, after the bombs of Wind Waker: flat drawings of curled puffs that always face you.
// Four drawings, made once. They don't fade: holes open in the middle of every curl and eat outwards, until only thin hooks are left.
import * as THREE from 'three';
import {hash} from '../world/shape';

const PIX = 256;
const mix = (a: number, b: number, k: number) => a + (b - a) * k,
  step = (a: number, b: number, v: number) => {
    const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
/** r: when a spot is eaten away (0 first, 1 last), g: light, b: the drawn lines, a: inside the puff or not */
function drawing(o: Uint8Array, tile: number) {
  // round heads around a big one; the ones further down lie in front
  const heads: [number, number, number, number][] = [[0, 0.02, 0.56, 1]],
    n = 7 + (tile % 2);
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.35 * hash(i, tile, 3)) / n) * Math.PI * 2 + tile,
      r = 0.27 + 0.13 * hash(i, tile, 5),
      d = 0.9 - r;
    heads.push([Math.cos(a) * d, Math.sin(a) * d, r, i % 2 ? 1 : -1]);
  }
  heads.push([mix(-0.2, 0.2, hash(tile, 8)), -0.2, 0.34, tile % 2 ? 1 : -1]);
  heads.sort((a, b) => b[1] - a[1]);
  const big = heads.findIndex(h => h[2] === 0.56);
  heads.unshift(...heads.splice(big, 1));
  for (let j = 0; j < PIX; j++)
    for (let i = 0; i < PIX; i++) {
      const x = ((i + 0.5) / PIX) * 2 - 1,
        y = ((j + 0.5) / PIX) * 2 - 1;
      let out = 9,
        front = -1,
        edge = 0;
      for (let k = 0; k < heads.length; k++) {
        const s = Math.hypot(x - heads[k][0], y - heads[k][1]) - heads[k][2];
        out = Math.min(out, s);
        if (s < 0) {
          front = k;
          edge = -s;
        }
      }
      const q = (((tile >> 1) * PIX + j) * PIX * 2 + (tile & 1) * PIX + i) * 4,
        [hx, hy, hr, way] = heads[Math.max(0, front)],
        dx = (x - hx) / hr,
        dy = (y - hy) / hr,
        d = Math.min(1, Math.hypot(dx, dy)),
        // one and a half turns inwards from the top edge
        turn = (((way * Math.atan2(dy, dx)) / (Math.PI * 2) + 1.25 + hash(front + 2, tile) * 0.2) % 1) + 0;
      let curl = 9;
      for (let k = 0; k < 2; k++) {
        const t = (turn + k) / 1.6;
        if (t < 1) curl = Math.min(curl, Math.abs(d - (0.84 - 0.66 * t)) / mix(0.06, 0.016, t));
      }
      // only some of them are curled all the way in; the rest are plain round heads
      if (front > 0 && hr < 0.335) curl = 9;
      const line = Math.max(1 - step(0.6, 1.2, curl), out < -0.05 ? 1 - step(0.012, 0.03, edge) : 0),
        light = 1 - step(0.98, 1.04, Math.hypot(dx + 0.2, dy - 0.32) - 0.12 * Math.max(0, y)),
        last = 0.12 + 0.6 * d * (0.72 + 0.28 * Math.cos((turn - 0.1) * 6.283)) + 0.22 * hash(front + 5, tile, 2);
      o[q] = 255 * Math.min(1, last);
      o[q + 1] = 255 * light;
      o[q + 2] = 255 * line;
      o[q + 3] = 255 * step(0.012, -0.012, out);
    }
}
let sheet: THREE.DataTexture | null = null;
export function curlSheet() {
  if (sheet) return sheet;
  const o = new Uint8Array(PIX * PIX * 16);
  for (let t = 0; t < 4; t++) drawing(o, t);
  sheet = new THREE.DataTexture(o, PIX * 2, PIX * 2, THREE.RGBAFormat);
  sheet.magFilter = THREE.LinearFilter;
  sheet.minFilter = THREE.LinearMipmapLinearFilter;
  sheet.generateMipmaps = true;
  sheet.needsUpdate = true;
  return sheet;
}
/** the colour of a spot. vPuff: what the first moment is tinted with, vAge.x: which drawing, vAge.y: age from 0 to 1, day: how light it is */
export const CURL_LOOK = `
	vec4 cT = texture2D( curlT, ( clamp( vTile, .004, .996 ) + vec2( mod( vAge.x, 2. ), floor( vAge.x * .5 ) ) ) * .5 );
	float eat = smoothstep( .46, 1., vAge.y );
	if ( cT.a < .5 || cT.r < eat ) discard;
	vec3 cC = mix( vec3( .74, .83, .93 ), vec3( 1., .995, .97 ), cT.g );
	cC = mix( cC, vec3( .6, .71, .85 ), cT.b * .7 );
	// lit from inside while the fire lasts
	cC = mix( cC, vPuff * mix( .82, 1.15, cT.g ), 1. - smoothstep( .05, .24, vAge.y ) );
	diffuseColor.rgb = cC * mix( mix( vec3( .34, .4, .56 ), vec3( 1. ), day ), vec3( 1. ), 1. - smoothstep( .05, .3, vAge.y ) );`;
