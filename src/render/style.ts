// The art style: a painted war diorama. Warm sun against cool shadows, brush strokes on every surface, bright worn edges, a sky with painted
// clouds. After Team Fortress 2's "illustrative rendering" (Mitchell, Francke, Eng 2007): shapes, hue and light tell things apart, small
// detail stays quiet. Everything is decided in shared places: one paint texture, the light shader of all surfaces, and the corners of the
// models (bake.ts, shape.ts). So it reaches the whole game, and drawing it costs one texture read per dot. Off: v0.94.
import * as THREE from 'three';
import {styleOn} from '../core/artStyle';
import {set} from '../core/settings';
import {GFX} from '../dev/perf';
import {fineOn} from './fine';
import {oldTex, shrink} from './retro';

// ---------- the paint ----------
const PIX = 512;
let paintSeed = 7;
const rn = () => (paintSeed = (paintSeed * 16807) % 2147483647) / 2147483647;
type Draw = (g: CanvasRenderingContext2D) => void;
/** one grey picture whose edges meet, as numbers around 0.5 */
function layer(base: number, draw: (put: (d: Draw, x: number, y: number, r: number) => void) => void): Uint8ClampedArray {
  const c = document.createElement('canvas');
  c.width = c.height = PIX;
  const g = c.getContext('2d', {willReadFrequently: true})!;
  g.fillStyle = `rgb(${base},${base},${base})`;
  g.fillRect(0, 0, PIX, PIX);
  draw((d, x, y, r) => {
    // what crosses an edge carries on from the other side
    for (const ox of [-PIX, 0, PIX])
      for (const oy of [-PIX, 0, PIX]) {
        if (x + ox + r < 0 || x + ox - r > PIX || y + oy + r < 0 || y + oy - r > PIX) continue;
        g.save();
        g.translate(x + ox, y + oy);
        d(g);
        g.restore();
      }
  });
  return g.getImageData(0, 0, PIX, PIX).data;
}
const grey = (v: number, a: number) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
/** a stroke of a flat brush: a few hairs side by side, thinner towards the end */
function stroke(len: number, w: number, ang: number, v: number, a: number): Draw {
  const hairs = Math.max(3, Math.round(w / 2.2)),
    bend = (rn() - 0.5) * len * 0.25,
    q = Array.from({length: hairs}, () => [rn(), rn(), rn()]);
  return g => {
    g.rotate(ang);
    for (let i = 0; i < hairs; i++) {
      const y = (i / (hairs - 1) - 0.5) * w,
        s = -len / 2 + q[i][0] * len * 0.18,
        e = len / 2 - q[i][1] * len * 0.3;
      g.strokeStyle = grey(v + (q[i][2] - 0.5) * 46, a);
      g.lineWidth = (w / hairs) * 1.5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(s, y);
      g.quadraticCurveTo(0, y + bend, e, y);
      g.stroke();
    }
  };
}
const blob = (r: number, v: number, a: number): Draw => {
  return g => {
    const k = g.createRadialGradient(0, 0, 0, 0, 0, r);
    k.addColorStop(0, grey(v, a));
    k.addColorStop(0.55, grey(v, a * 0.7));
    k.addColorStop(1, grey(v, 0));
    g.fillStyle = k;
    g.fillRect(-r, -r, r * 2, r * 2);
  };
};
/** raw: the number of a picture that keeps its own values */
function pack(l: Uint8ClampedArray[], raw = -1): THREE.DataTexture {
  const n = PIX * PIX,
    o = new Uint8Array(n * 4);
  l.forEach((d, c) => {
    // the average has to be exactly the middle, or a surface would change its brightness with distance
    let s = 0,
      v = 0;
    for (let i = 0; i < n; i++) s += d[i * 4];
    s /= n;
    for (let i = 0; i < n; i++) v += (d[i * 4] - s) ** 2;
    const k = raw === c ? 1 : 36 / Math.sqrt(v / n),
      off = raw === c ? 0 : 127.5 - s * k;
    for (let i = 0; i < n; i++) o[i * 4 + c] = Math.max(0, Math.min(255, d[i * 4] * k + off));
  });
  const small = oldTex(),
    t = small
      ? new THREE.DataTexture(shrink(o, PIX, 8, 17, 1.5, raw), PIX / 8, PIX / 8, THREE.RGBAFormat)
      : new THREE.DataTexture(o, PIX, PIX, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = GFX.soft ? THREE.LinearMipmapNearestFilter : THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = GFX.soft ? 1 : 4;
  t.needsUpdate = true;
  // the engine copies the shared values for every material: all of them mean this one picture
  t.clone = () => t;
  return t;
}
/** r: brush strokes, g: wear (chips and scratches), b: large soft clouds of colour, a: clouds for the sky */
function paintTexture() {
  paintSeed = 7;
  const strokes = layer(128, put => {
      for (let i = 0; i < 90; i++) put(blob(40 + rn() * 70, rn() < 0.5 ? 96 : 162, 0.22), rn() * PIX, rn() * PIX, 110);
      for (let i = 0; i < 520; i++) {
        const l = 30 + rn() * 74;
        put(stroke(l, 6 + rn() * 15, (rn() - 0.5) * 0.7 + (rn() < 0.22 ? 1.57 : 0), rn() < 0.5 ? 92 : 168, 0.2), rn() * PIX, rn() * PIX, l);
      }
    }),
    wear = layer(128, put => {
      for (let i = 0; i < 260; i++) {
        const l = 5 + rn() * 26;
        put(stroke(l, 1.4, rn() * 6.3, rn() < 0.4 ? 40 : 235, 0.5), rn() * PIX, rn() * PIX, l);
      }
      for (let i = 0; i < 420; i++) put(blob(1 + rn() * 4.5, rn() < 0.55 ? 25 : 245, 0.9), rn() * PIX, rn() * PIX, 6);
    }),
    clouds = layer(128, put => {
      for (let i = 0; i < 80; i++) {
        const r = 50 + rn() * 110;
        put(blob(r, rn() < 0.5 ? 20 : 236, 0.34), rn() * PIX, rn() * PIX, r);
      }
    }),
    sky = layer(30, put => {
      // heaps: a flat foot, round heads on top
      for (let i = 0; i < 9; i++) {
        const X = rn() * PIX,
          Y = rn() * PIX,
          W = 60 + rn() * 80;
        for (let k = 0; k < 26; k++) {
          const u = rn() * 2 - 1,
            r = (0.16 + 0.24 * rn()) * W * (1.15 - Math.abs(u));
          put(blob(r * 1.25, 255, 0.5), X + u * W, Y - rn() * W * 0.34 * (1 - u * u), r * 1.3);
        }
      }
    });
  return pack([strokes, wear, clouds, sky], 3);
}
/** the ground, one pattern each: r sand, g grass, b snow, a jungle floor */
function landTexture() {
  paintSeed = 99;
  const sand = layer(128, put => {
      for (let i = 0; i < 60; i++) put(blob(60 + rn() * 60, rn() < 0.5 ? 100 : 158, 0.3), rn() * PIX, rn() * PIX, 120);
      // ripples blown by the wind
      for (let i = 0; i < 210; i++) {
        const l = 50 + rn() * 90;
        put(stroke(l, 3 + rn() * 5, 0.25 + (rn() - 0.5) * 0.35, rn() < 0.55 ? 84 : 176, 0.24), rn() * PIX, rn() * PIX, l);
      }
      for (let i = 0; i < 90; i++) put(blob(1.5 + rn() * 3, 58, 0.6), rn() * PIX, rn() * PIX, 6);
    }),
    grass = layer(128, put => {
      for (let i = 0; i < 70; i++) put(blob(40 + rn() * 70, rn() < 0.5 ? 84 : 170, 0.34), rn() * PIX, rn() * PIX, 110);
      // tufts: short strokes fanning out, in heaps
      for (let i = 0; i < 520; i++) {
        const x = rn() * PIX,
          y = rn() * PIX,
          v = rn() < 0.5 ? 78 : 186;
        for (let k = 0; k < 4; k++) {
          const l = 9 + rn() * 15;
          put(stroke(l, 2.6, -1.57 + (k - 1.5) * 0.42 + (rn() - 0.5) * 0.3, v, 0.36), x + (k - 1.5) * 4, y, l);
        }
      }
    }),
    snow = layer(128, put => {
      for (let i = 0; i < 46; i++) put(blob(70 + rn() * 80, rn() < 0.5 ? 88 : 166, 0.32), rn() * PIX, rn() * PIX, 150);
      for (let i = 0; i < 120; i++) {
        const l = 60 + rn() * 100;
        put(stroke(l, 5 + rn() * 9, -0.2 + (rn() - 0.5) * 0.5, rn() < 0.5 ? 104 : 156, 0.16), rn() * PIX, rn() * PIX, l);
      }
    }),
    floor = layer(128, put => {
      for (let i = 0; i < 90; i++) put(blob(30 + rn() * 60, rn() < 0.5 ? 70 : 176, 0.36), rn() * PIX, rn() * PIX, 90);
      // leaves on the ground
      for (let i = 0; i < 620; i++) {
        const l = 10 + rn() * 18,
          a = rn() * 6.3,
          v = rn() < 0.5 ? 74 : 190;
        put(
          g => {
            g.rotate(a);
            g.fillStyle = grey(v, 0.34);
            g.beginPath();
            g.ellipse(0, 0, l / 2, l / 5.5, 0, 0, 7);
            g.fill();
          },
          rn() * PIX,
          rn() * PIX,
          l,
        );
      }
    });
  return pack([sand, grass, snow, floor]);
}
/** what lies on the ground, one pattern each: r gravel, g cracks in dry ground, b small round leaves, a straw and dead leaves */
function soilTexture() {
  paintSeed = 1234;
  const gravel = layer(118, put => {
      for (let i = 0; i < 60; i++) put(blob(30 + rn() * 50, rn() < 0.5 ? 92 : 146, 0.3), rn() * PIX, rn() * PIX, 80);
      // stones of every size, the large ones last: a shadow below, a light top
      for (let i = 0; i < 1500; i++) {
        const r = 2.2 + 9 * (i / 1500) ** 3 * (0.5 + rn()) + rn() * 2.4,
          f = 0.62 + rn() * 0.3,
          a = rn() * 6.3,
          v = 120 + rn() * 90,
          n = 5 + ((rn() * 3) | 0),
          e = Array.from({length: n}, () => 0.8 + rn() * 0.34),
          shape = (g: CanvasRenderingContext2D, k: number) => {
            g.beginPath();
            for (let j = 0; j < n; j++) {
              const t = (j / n) * 6.283;
              g.lineTo(Math.cos(t) * r * e[j] * k, Math.sin(t) * r * e[j] * k * f);
            }
            g.closePath();
            g.fill();
          };
        put(
          g => {
            g.translate(r * 0.16, r * 0.26);
            g.rotate(a);
            g.fillStyle = grey(38, 0.55);
            shape(g, 1.12);
            g.rotate(-a);
            g.translate(-r * 0.16, -r * 0.26);
            g.rotate(a);
            g.fillStyle = grey(v, 0.95);
            shape(g, 1);
            g.rotate(-a);
            g.translate(-r * 0.12, -r * 0.16);
            g.rotate(a);
            g.fillStyle = grey(v + 38, 0.75);
            shape(g, 0.58);
          },
          rn() * PIX,
          rn() * PIX,
          r * 2,
        );
      }
    }),
    cracks = crackLayer(),
    leaves = layer(112, put => {
      for (let i = 0; i < 60; i++) put(blob(30 + rn() * 60, rn() < 0.5 ? 78 : 150, 0.36), rn() * PIX, rn() * PIX, 90);
      // three round leaves to a stalk
      for (let i = 0; i < 900; i++) {
        const r = 2.6 + rn() * 3.6,
          v = 96 + rn() * 110,
          a = rn() * 6.3;
        put(
          g => {
            g.rotate(a);
            for (let k = 0; k < 3; k++) {
              g.rotate(2.094);
              g.fillStyle = grey(44, 0.4);
              g.beginPath();
              g.arc(r * 1.05, r * 0.3, r, 0, 7);
              g.fill();
              g.fillStyle = grey(v, 0.9);
              g.beginPath();
              g.arc(r * 0.95, 0, r * 0.9, 0, 7);
              g.fill();
            }
          },
          rn() * PIX,
          rn() * PIX,
          r * 3,
        );
      }
    }),
    litter = layer(120, put => {
      for (let i = 0; i < 50; i++) put(blob(30 + rn() * 60, rn() < 0.5 ? 86 : 156, 0.34), rn() * PIX, rn() * PIX, 90);
      for (let i = 0; i < 900; i++) {
        const l = 8 + rn() * 26;
        put(stroke(l, 2 + rn() * 1.4, rn() * 6.3, rn() < 0.42 ? 62 : 206, 0.5), rn() * PIX, rn() * PIX, l);
      }
    });
  return pack([gravel, cracks, leaves, litter]);
}
/** dry ground, torn into plates: dark lines halfway between two neighbours */
function crackLayer(): Uint8ClampedArray {
  const n = 9,
    c = PIX / n,
    px: number[] = [],
    py: number[] = [],
    pv: number[] = [],
    o = new Uint8ClampedArray(PIX * PIX * 4);
  for (let i = 0; i < n * n; i++) {
    px.push(0.12 + rn() * 0.76);
    py.push(0.12 + rn() * 0.76);
    pv.push(rn());
  }
  for (let y = 0, q = 0; y < PIX; y++)
    for (let x = 0; x < PIX; x++, q += 4) {
      // (the lines wobble)
      const u = (x + 5 * Math.sin((y / PIX) * 6.283 * 7) + 3 * Math.sin((y / PIX) * 6.283 * 17)) / c,
        v = (y + 5 * Math.sin((x / PIX) * 6.283 * 6) + 3 * Math.sin((x / PIX) * 6.283 * 19)) / c,
        a = Math.floor(u),
        b = Math.floor(v);
      let d1 = 9,
        d2 = 9,
        w = 0;
      for (let i = a - 1; i <= a + 1; i++)
        for (let j = b - 1; j <= b + 1; j++) {
          const k = (((j % n) + n) % n) * n + (((i % n) + n) % n),
            d = Math.hypot(i + px[k] - u, j + py[k] - v);
          if (d < d1) ((d2 = d1), (d1 = d), (w = pv[k]));
          else if (d < d2) d2 = d;
        }
      const e = d2 - d1;
      // a dark gap, a light edge that has curled up, a calm plate
      o[q] = e < 0.045 ? 20 : e < 0.075 ? 20 + (e - 0.045) * 4600 : e < 0.16 ? 172 - (e - 0.075) * 330 : 122 + w * 44;
    }
  return o;
}

// ---------- the light ----------
/** shared by every surface. x: how fine the strokes are (the garage is built small), y: how much light comes back from the sky, z: time for the shadows of the clouds,
 *  w: 1 while the finest detail is drawn (render/fine.ts) */
export const ART = {value: new THREE.Vector4(1, 1, 0, 0)};
/** the sky overhead, and how much of a sunset there is: what stands far away and high fades into this, not into the colour of the horizon */
export const HIGH = {value: new THREE.Vector4(0, 0, 0, 0)};
/** where the sun is, and the glow the sky has around it */
export const SUND = {value: new THREE.Vector3(0, 1, 0)};
export const GLOW = {value: new THREE.Vector3(0, 0, 0)};
/** the weather's marks on the ground. x: how wet it is where it rains, y: fresh snow on the bare spots of the snow lands, z: clouds in front of the sun */
export const SKYW = {value: new THREE.Vector3(0, 0, 0)};
export let PAINT: THREE.DataTexture, LANDT: THREE.DataTexture;
let SOILT: THREE.DataTexture;
export let lite = false;
/** up close every surface shows a second, finer layer: leaves on what is green and soft, grain and scratches on the rest */
const GRAIN = `#ifndef CALMPAINT
		float fN = art.w * ( 1. - smoothstep( 380., 1100., vViewPosition.z ) );
		if ( fN > .01 ) {
			if ( abs( vEdge.w - .05 ) < .012 ) {
				float lf = texture2D( landT, aU * .0165 * art.x ).a - .5;
				diffuseColor.rgb *= 1. + lf * fN * vec3( 1.05, .85, .6 );
				artH = lf * 3.6 * fN;
			} else {
				vec4 aF = texture2D( paintT, aU * .034 * art.x + .37 );
				float gr = ( ( aF.r - .5 ) * .6 + ( aF.g - .5 ) * .5 ) * ( vEdge.w > .5 && vEdge.w < .99 ? .45 : 1. );
				diffuseColor.rgb *= 1. + gr * .3 * fN;
				artH = gr * RELK * fN / art.x;
			}
		}
		#endif`;
/** the finer layer has a little height of its own, so the light catches it */
const RELIEF = `#ifndef CALMPAINT
	if ( art.w > 0. ) {
		vec3 rX = dFdx( vViewPosition ), rY = dFdy( vViewPosition ), rA = cross( rY, normal ), rB = cross( normal, rX );
		float rD = dot( rX, rA ), hX = dFdx( artH ), hY = dFdy( artH );
		// (by night light comes in low, from lamps: every bump would throw a stripe)
		hX *= art.y; hY *= art.y;
		vec3 rG = sign( rD ) * ( hX * rA + hY * rB );
		// (a step in the pattern is not a cliff)
		float rL = length( rG ), rM = abs( rD ) * .55 + 1e-9;
		normal = normalize( abs( rD ) * normal + rG * min( 1., rM / max( rL, 1e-9 ) ) );
	}
	#endif`;
/** what is alive stands out in the dark, in its own paint: its colours a little lighter, with a cool rim. (It was a flat grey laid over
 *  everything, so at dusk and at night all tanks looked washed out.) Where a lamp shines on it already it is not needed */
const NIGHTGLOW = `if ( emissive.g > 0. ) {
		vec3 gP = diffuseColor.rgb;
		float gR = 1. - saturate( dot( normal, normalize( vViewPosition ) ) ), gU = .5 + .5 * dot( normal, viewMatrix[1].xyz );
		float gK = max( dot( gP, vec3( .299, .587, .114 ) ), .04 ), gL = dot( outgoingLight, vec3( .299, .587, .114 ) ) / gK;
		// (dark paint gets more of it, or a green tank could not be told from the grass)
		gP *= clamp( .3 / gK, 1., 1.9 );
		outgoingLight += emissive.g * saturate( 1.1 - gL ) * ( gP * ( 1.2 + 1.2 * gU ) + gR * gR * ( .25 + .75 * gP ) * vec3( .55, .66, .8 ) );
	}`;
/** dirt and shade that are part of the paint, as on a PS2: grime in patches, a little darker towards the underside. Not on leaves, and less on
 *  tanks, whose colour says whose they are */
const DIRT = `if ( abs( vEdge.w - .05 ) > .012 ) {
			float dB = texture2D( paintT, aU * .0031 * art.x + .13 ).b;
			float dirt = smoothstep( .44, .64, dB * .6 + aT.b * .25 + aT.r * .25 ) * ( vEdge.w > .99 ? .42 : vEdge.w > .5 ? .5 : .85 );
			diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( .62, .53, .42 ) + vec3( .035, .026, .014 ), dirt );
			diffuseColor.rgb *= .84 + .2 * saturate( vArtN.y * .5 + .6 );
		}`;
/** shine the way a PS2 did it: no reflection is worked out, a picture of the sky slides over the metal. A narrow band in the colour of sky and
 *  paint, never plain white: that would wash the tank out */
const SHINE = `#ifndef CALMPAINT
		float shK = vEdge.w > .99 ? 0. : vEdge.w >= .5 ? 1. : smoothstep( .2, .34, vEdge.w ) * .7;
		if ( shK > 0. ) {
			vec3 vS = normalize( vViewPosition ), nS = nonPerturbedNormal, rS = normalize( reflect( - vS, nS ) * mat3( viewMatrix ) );
			float b1 = ( rS.y - .3 ) * 5., b2 = ( rS.y - .78 ) * 9.;
			float hot = pow( max( dot( rS, sunD ), 0. ), 14. ), fS = 1. - saturate( dot( nS, vS ) );
			outgoingLight += shK * ( .35 + .65 * fS * fS )
				* ( high.rgb * 1.5 * ( exp( - b1 * b1 ) + .45 * exp( - b2 * b2 ) ) * ( .35 + .65 * diffuseColor.rgb ) + directionalLights[0].color * hot * .7 * ( .4 + .6 * diffuseColor.rgb ) );
		}
		#endif`;
/** the flash when something is hit (0 to 1) and its glow at night */
export function glow(m: any, hit: number, night: number) {
  if (!m.emissive) return;
  if (!styleOn()) m.emissive.setRGB(hit * 0.75 + night, hit * 0.62 + night * 0.98, hit * 0.55 + night * 0.88);
  else if (set.paintGlow === false) m.emissive.setRGB(hit, 0, night);
  else m.emissive.setRGB(hit, night, 0);
}
/** has to run before the first material is used */
export function initStyle() {
  document.body.classList.toggle('art', styleOn());
  if (!styleOn()) return;
  // without a graphics card every dot is worked out by the processor: colours, light and sky stay, the brush strokes go
  lite = GFX.soft;
  PAINT = paintTexture();
  LANDT = landTexture();
  const L = (THREE.ShaderLib as any).lambert;
  const fine = fineOn();
  const put = (which: 'vertexShader' | 'fragmentShader', at: string, code: string) => {
    if (!L[which].includes(at)) return console.warn('light shader changed, no paint:', at);
    L[which] = L[which].replace(at, () => code);
  };
  L.uniforms.paintT = {value: PAINT};
  L.uniforms.landT = {value: LANDT};
  // plain numbers and vectors are copied per material too: this one stays the same object
  (ART.value as any).clone = () => ART.value;
  L.uniforms.art = {value: ART.value};
  (HIGH.value as any).clone = () => HIGH.value;
  L.uniforms.high = {value: HIGH.value};
  (SUND.value as any).clone = () => SUND.value;
  L.uniforms.sunD = {value: SUND.value};
  (GLOW.value as any).clone = () => GLOW.value;
  L.uniforms.glow = {value: GLOW.value};
  put('fragmentShader', '#include <fog_pars_fragment>', '#include <fog_pars_fragment>\nuniform vec4 high; uniform vec3 sunD, glow;');
  // (the same steps of colour as in render/sky.ts)
  put(
    'fragmentShader',
    '#include <fog_fragment>',
    `#ifdef USE_FOG
	float farF = smoothstep( fogNear, fogFar, vFogDepth );
	if ( farF > .004 ) {
		vec3 dF = normalize( - vViewPosition * mat3( viewMatrix ) );
		float hF = max( dF.y, 0. ), sF = max( dot( dF, sunD ), 0. );
		vec3 hC = mix( fogColor, high.rgb, smoothstep( 0., .62, pow( hF, .72 ) ) );
		if ( high.w > .01 ) {
			float wF = dot( normalize( dF.xz + 1e-4 ), normalize( sunD.xz ) ) * .5 + .5;
			hC = mix( hC, mix( vec3( .62, .42, .72 ), vec3( 1., .56, .42 ), wF ), smoothstep( .015, .1, hF ) * ( 1. - smoothstep( .12, .55, hF ) ) * high.w * .62 );
			hC = mix( hC, vec3( 1., .66, .28 ), smoothstep( .01, .05, hF ) * ( 1. - smoothstep( .05, .3, hF ) ) * wF * wF * wF * high.w * .7 );
		}
		hC += glow * ( pow( sF, 6. ) * .2 + pow( sF, 48. ) * .42 ) * smoothstep( .0, .05, hF );
		gl_FragColor.rgb = mix( gl_FragColor.rgb, hC, farF );
	}
	#endif`,
  );
  // `emissive` carries three numbers here, not a colour (see glow()): the flash of a hit, the night glow, and the grey night glow of old
  put(
    'fragmentShader',
    'vec3 totalEmissiveRadiance = emissive;',
    'vec3 totalEmissiveRadiance = emissive.r * vec3( .75, .62, .55 ) + emissive.b * vec3( 1., .98, .88 );',
  );
  put('fragmentShader', '#include <opaque_fragment>', NIGHTGLOW + '\n#include <opaque_fragment>');
  // very bright things keep their drawing instead of turning into white patches
  put(
    'fragmentShader',
    '#include <opaque_fragment>',
    'outgoingLight = min( outgoingLight, .78 + ( outgoingLight - .78 ) / ( 1. + max( outgoingLight - .78, 0. ) * 4.6 ) );\n#include <opaque_fragment>',
  );
  if (lite) return;
  put(
    'vertexShader',
    '#include <common>',
    '#include <common>\nattribute vec4 edge;varying vec3 vArtP;varying vec3 vArtN;varying vec4 vEdge;',
  );
  put(
    'vertexShader',
    '#include <fog_vertex>',
    `#include <fog_vertex>
	{
		mat4 aM = modelMatrix;
		#ifdef USE_INSTANCING
			aM = aM * instanceMatrix;
		#endif
		// the strokes are as wide on a small thing as on a large one
		vArtP = position * vec3( length( aM[0].xyz ), length( aM[1].xyz ), length( aM[2].xyz ) );
		vArtN = normal;
		vEdge = vec4( edge.xyz * 400., edge.w );
	}`,
  );
  put(
    'fragmentShader',
    '#include <common>',
    '#include <common>\nuniform sampler2D paintT,landT;uniform vec4 art;varying vec3 vArtP;varying vec3 vArtN;varying vec4 vEdge;float artGloss=0.,artH=0.;\n#define RELK ' +
      // (the few steps of the small pictures would stand out as dents in low light)
      (oldTex() ? '.28' : '.9') +
      '\n#ifdef CALMPAINT\n#define PAINTK .24\n#define EDGEK .34\n#else\n#define PAINTK .5\n#define EDGEK .8\n#endif',
  );
  put(
    'fragmentShader',
    '#include <color_fragment>',
    `#include <color_fragment>
	#ifndef PLAINPAINT
	{
		vec3 aN = abs( vArtN );
		vec2 aU = aN.y > max( aN.x, aN.z ) ? vArtP.xz : ( aN.x > aN.z ? vArtP.zy : vArtP.xy );
		#ifdef CALMPAINT
			// houses stand at any angle: the strokes run along the wall, not along the map
			if ( aN.y < .7 ) aU = vec2( dot( vArtP.xz, normalize( vec2( vArtN.z, - vArtN.x ) ) ), vArtP.y );
		#endif
		vec4 aT = texture2D( paintT, aU * .0082 * art.x );
		// brush strokes, and patches that lean warm or cool
		diffuseColor.rgb *= 1. + ( aT.r - .5 ) * PAINTK;
		diffuseColor.rgb *= mix( vec3( .9, .985, 1.1 ), vec3( 1.1, 1.015, .9 ), saturate( .5 + ( aT.b - .5 ) * 1.5 ) );
		${oldTex() ? DIRT : ''}
		if ( vEdge.w < .99 ) {
			// tanks: patches of a darker tone, sprayed on
			float aC = step( .5, vEdge.w );
			diffuseColor.rgb *= mix( vec3( 1. ), vec3( .6, .64, .66 ), aC * smoothstep( .5, .56, aT.b + ( aT.r - .5 ) * .22 ) );
			// chips and scratches, more of them on metal
			diffuseColor.rgb += ( aT.g - .5 ) * ( .05 + .3 * min( vEdge.w, .34 ) ) * .6;
			// worn edges: a light, ragged line
			float eD = min( vEdge.x, min( vEdge.y, vEdge.z ) ), eP = fwidth( eD ) + .0001;
			float eW = .8 + ( aT.r - .5 ) * 1.1 + ( aT.g - .5 ) * .9;
			#ifdef CALMPAINT
				// (masonry: a thin, even line)
				eW = .5 + ( aT.r - .5 ) * .35;
			#endif
			float eK = ( 1. - smoothstep( eW - max( .35, eP ), eW + max( .15, eP * .5 ), eD ) ) * min( 1., 1.6 / eP );
			diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.42 + vec3( .1, .088, .062 ), eK * EDGEK );
			artGloss = ( aC > 0. ? .2 : vEdge.w ) * ( 1. + ( aT.r - .5 ) * 2. );
		}
		${fine ? GRAIN : ''}
	}
	#endif`,
  );
  if (fine) put('fragmentShader', '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + RELIEF);
  L.fragmentShader = L.fragmentShader.replace('#include <lights_lambert_pars_fragment>', () =>
    (THREE.ShaderChunk as any).lights_lambert_pars_fragment.replace(
      'vec3 irradiance = dotNL * directLight.color;',
      `// round shapes keep a crisp light side, and the edge of the light turns warm before it goes cool
	float lit = dotNL * ( 1.36 - .36 * dotNL );
	vec3 irradiance = pow( vec3( lit ), vec3( .82, 1., 1.14 ) ) * directLight.color;
	float gl = saturate( dot( geometryNormal, normalize( directLight.direction + geometryViewDir ) ) );
	gl *= gl; gl *= gl; gl *= gl; gl *= gl;
	reflectedLight.directDiffuse += directLight.color * gl * artGloss * .3;`,
    ),
  );
  put(
    'fragmentShader',
    'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;',
    `vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#if NUM_DIR_LIGHTS > 0 && ! defined( PLAINPAINT )
	{
		${set.shine !== false ? SHINE : ''}
		// light thrown back by the sky on the side away from the sun, so the shaded side keeps its shape
		float bK = saturate( .25 - .75 * dot( normal, directionalLights[0].direction ) );
		outgoingLight += diffuseColor.rgb * bK * art.y * vec3( .2, .27, .4 );
		// a thin rim on what faces up: it lifts the outline off the background
		float rF = 1. - saturate( dot( normal, normalize( vViewPosition ) ) );
		float rU = saturate( .35 + .65 * dot( normal, viewMatrix[1].xyz ) );
		outgoingLight += rF * rF * rF * rU * art.y * ( .2 + .8 * diffuseColor.rgb ) * vec3( .5, .6, .72 );
	}
	#endif`,
  );
}
/** for materials that paint themselves: the ground, the grass on it */
export function noPaint<T extends THREE.Material>(m: T): T {
  if (styleOn()) (m as any).defines = {...((m as any).defines ?? {}), PLAINPAINT: 1};
  return m;
}
/** up close: the pattern once more, four times finer, with some height to it. Everywhere: worn spots in the green, moss and drifts */
const EARTH = `if ( art.w > 0. ) {
			vec4 g4 = texture2D( paintT, vGP * .127 + .21 );
			float sp = smoothstep( .57, .7, g4.b + ( g1.r - .5 ) * .25 );
			vec3 un = ( vLand.g + vLand.a ) * vec3( 1.12, .9, .66 ) + vLand.r * vec3( .9, .87, .84 ) + vLand.b * vec3( .93, .97, 1.02 );
			c *= mix( vec3( 1. ), un / wS, sp * .75 );
			float fN = 1. - smoothstep( 320., 1150., vViewPosition.z );
			if ( fN > .01 ) {
				vec4 g3 = texture2D( landT, vec2( vGP.x * 3.7 - vGP.y * .9, vGP.y * 3.7 + vGP.x * .9 ) );
				float p3 = dot( g3, vLand ) / wS - .5;
				k += p3 * .8 * fN;
				artH = ( p1 * 2.6 + p3 * 1.1 + artS * 1.5 ) * fN;
			}
		}`;
/** bare patches and dry or lush ones (world/soil.ts), each land in its own way. The mask comes soft from the corners of the ground and is frayed
 *  here. They take the colour of the land they lie in and change it, so whatever tints the ground shows in them as well */
const SOIL = `{
			vec4 s1 = texture2D( soilT, vGP * 1.13 + vec2( .3, .7 ) );
			float ragged = ( g1.g - .5 ) * .34 + ( g2.r - .5 ) * .5;
			float bare = smoothstep( .3, .62, vSoil.x + ragged * smoothstep( 0., .22, vSoil.x ) );
			float dry = saturate( vSoil.y + ragged * .5 );
			vec4 w = vLand / wS;
			bare *= 1. - skyW.y * w.b;
			// overgrown ground: clover where it is lush, straw where it is dry. Sand: ripples dark or pale. Snow: bluish ice or drifts
			float lush = 1. - smoothstep( .12, .42, dry ), straw = smoothstep( .58, .9, dry );
			vec3 t = w.g * mix( mix( vec3( 1. ), vec3( .74, .93, .78 ), lush ), vec3( 1.13, 1., .84 ), straw )
				+ w.a * mix( mix( vec3( 1. ), vec3( .92, 1.16, .74 ), lush ), vec3( 1.14, .95, .8 ), straw )
				+ w.r * mix( mix( vec3( 1. ), vec3( .95, .87, .8 ), lush ), vec3( 1.05, 1.03, .98 ), straw )
				+ w.b * mix( mix( vec3( 1. ), vec3( .91, .97, 1.02 ), lush ), vec3( 1.03, 1.02, 1.01 ), straw );
			float o = ( w.g + w.a * .8 ) * ( lush * ( s1.b - .5 ) * 1.15 + straw * ( s1.a - .5 ) * .95 ) + w.a * ( 1. - lush ) * ( s1.a - .5 ) * .6
				+ w.b * lush * ( .5 - abs( s1.g - .5 ) ) * -.25;
			// bare ground: earth with gravel, dark leaf mould, a crust of cracked clay, frozen earth between the snow
			vec3 bt = w.g * vec3( .92, .62, .7 ) + w.a * vec3( 1., .7, .74 ) + w.r * vec3( .84, .78, .73 ) + w.b * vec3( .7, .68, .67 );
			float bo = ( w.g + w.b ) * ( s1.r - .5 ) * 1.5 + w.a * ( ( s1.a - .5 ) * .9 + ( s1.r - .5 ) * .6 )
				+ w.r * mix( ( s1.g - .5 ) * 1.35, ( s1.r - .5 ) * 1.25, smoothstep( .4, .6, dry ) );
			c *= mix( t, bt, bare );
			// (from far away the small pattern is only noise)
			float nS = 1. - smoothstep( 900., 2600., vViewPosition.z );
			k = mix( k, k * .45, bare ) + mix( o, bo, bare ) * nS;
			artS = mix( o * .5, bo, bare ) * nS;
		}`;
/** the ground's own paint: a pattern for each kind of land, light and dark strokes instead of one flat colour, and the shadows of clouds */
export function paintGround(m: THREE.MeshLambertMaterial) {
  if (!styleOn()) return;
  noPaint(m);
  if (lite) (m as any).defines.ARTLITE = 1;
  m.map = null;
  const fine = !lite && fineOn(),
    soil = !lite && set.soil !== false;
  if (soil) SOILT ??= soilTexture();
  m.onBeforeCompile = s => {
    s.uniforms.landT = {value: LANDT};
    s.uniforms.skyW = SKYW;
    if (soil) s.uniforms.soilT = {value: SOILT};
    if (lite) s.fragmentShader = 'uniform sampler2D paintT;uniform vec4 art;\n' + s.fragmentShader;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 land;attribute vec2 soil;varying vec4 vLand;varying vec2 vGP,vSoil;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvLand=land;vGP=uv;vSoil=soil;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\n' +
          (lite ? 'uniform sampler2D landT;' : '') +
          (soil ? 'uniform sampler2D soilT;' : '') +
          'uniform vec3 skyW;varying vec4 vLand;varying vec2 vGP,vSoil;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
	{
		vec4 g1 = texture2D( landT, vGP );
		// the same picture again, much larger and turned, so nothing repeats in view
		#ifdef ARTLITE
		vec4 g2 = vec4( .5 );
		#else
		vec4 g2 = texture2D( landT, vec2( vGP.x * .137 + vGP.y * .061, vGP.y * .137 - vGP.x * .061 ) );
		#endif
		float wS = dot( vLand, vec4( 1. ) ) + .001;
		float p1 = dot( g1, vLand ) / wS - .5, p2 = dot( g2, vLand ) / wS - .5;
		#ifdef ARTLITE
		float big = 0.;
		#else
		float big = texture2D( paintT, vGP * .031 ).b - .5;
		#endif
		float k = p1 * 1.15 + p2 * .75;
		vec3 c = diffuseColor.rgb;
		float artS = 0.;
		${soil ? SOIL : ''}
		${fine ? EARTH : ''}
		#ifndef ARTLITE
		// steep ground is bare earth in layers
		float wl = smoothstep( .9, .62, normalize( vArtN ).y );
		if ( wl > .01 ) {
			vec2 wp = vec2( ( vGP.x + vGP.y ) * 1.7, vArtP.y * .0075 );
			vec4 gw = texture2D( paintT, wp );
			float ly = vArtP.y * .052 + ( gw.b - .5 ) * 1.6, lf = fract( ly ), ln = fract( sin( floor( ly ) * 12.99 ) * 43758.5 );
			vec3 wc = mix( vec3( .5, .36, .25 ), vec3( .72, .55, .37 ), ln ) * ( 1. + ( gw.r - .5 ) * .7 ) * mix( .72, 1.12, smoothstep( .0, .2, lf ) );
			c = mix( c, mix( wc, c * .8, .28 ), wl );
			k *= 1. - wl * .8;
		}
		#endif
		diffuseColor.rgb = c * ( 1. + k * vec3( .4, .34, .32 ) ) * mix( vec3( .92, .98, 1.05 ), vec3( 1.07, 1.02, .91 ), saturate( .5 + big * 1.4 ) );
		#ifndef ARTLITE
		// clouds drift over the land
		float cl = texture2D( paintT, vGP * .0165 + vec2( art.z, art.z * .4 ) ).b;
		diffuseColor.rgb *= mix( vec3( 1. ), vec3( .74, .8, .92 ), smoothstep( .56, .74, cl ) * ( 1. - skyW.z ) );
		// wet ground is darker and a little cooler, most of all in the hollows of the pattern. Not the desert and not the snow
		diffuseColor.rgb *= mix( vec3( 1. ), vec3( .56, .62, .7 ), skyW.x * saturate( 1. - ( vLand.r + vLand.b ) / wS ) * saturate( .85 - k * .6 ) );
		#endif
	}`,
      );
  };
  m.customProgramCacheKey = () => 'artGround';
}

/** the same brush strokes for what lamps light evenly: rooms. (Their shader knows no sun, so it has none of the rest) */
export function indoorPaint<T extends THREE.MeshBasicMaterial>(m: T): T {
  if (lite) return m;
  const was = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    was.call(m, s, r);
    s.uniforms.paintT = {value: PAINT};
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoomP,vRoomN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoomP=position;vRoomN=normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D paintT;varying vec3 vRoomP,vRoomN;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
	{
		vec2 q = abs( vRoomN.y ) > .7 ? vRoomP.xz : vec2( dot( vRoomP.xz, normalize( vec2( vRoomN.z, - vRoomN.x ) + 1e-5 ) ), vRoomP.y );
		vec4 a = texture2D( paintT, q * .0082 ), b = texture2D( paintT, q * .0021 + .3 );
		diffuseColor.rgb *= 1. + ( a.r - .5 ) * .26 + ( b.b - .5 ) * .3;
		diffuseColor.rgb *= mix( vec3( .95, .99, 1.05 ), vec3( 1.05, 1.01, .95 ), saturate( .5 + ( a.b - .5 ) * 1.5 ) );
	}`,
      );
  };
  const key = m.customProgramCacheKey;
  m.customProgramCacheKey = () => key.call(m) + 'indoor';
  return m;
}
