// The art style: a painted war diorama. Warm sun against cool shadows, brush strokes on every surface, bright worn edges, a sky with painted
// clouds. After Team Fortress 2's "illustrative rendering" (Mitchell, Francke, Eng 2007): shapes, hue and light tell things apart, small
// detail stays quiet. Everything is decided in shared places: one paint texture, the light shader of all surfaces, and the corners of the
// models (bake.ts, shape.ts). So it reaches the whole game, and drawing it costs one texture read per dot. Off: v0.94.
import * as THREE from 'three';
import {animeOn, styleOn} from '../core/artStyle';
import {GFX} from '../dev/perf';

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
  const t = new THREE.DataTexture(o, PIX, PIX, THREE.RGBAFormat);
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

// ---------- the light ----------
/** shared by every surface. x: how fine the strokes are (the garage is built small), y: how much light comes back from the sky, z: time for the shadows of the clouds */
export const ART = {value: new THREE.Vector3(1, 1, 0)};
export let PAINT: THREE.DataTexture, LANDT: THREE.DataTexture;
export let lite = false;
/** has to run before the first material is used */
export function initStyle() {
  document.body.classList.toggle('art', styleOn());
  if (!styleOn()) return;
  // without a graphics card every dot is worked out by the processor: colours, light and sky stay, the brush strokes go
  lite = GFX.soft;
  PAINT = paintTexture();
  LANDT = landTexture();
  const L = (THREE.ShaderLib as any).lambert;
  const put = (which: 'vertexShader' | 'fragmentShader', at: string, code: string) => {
    if (!L[which].includes(at)) return console.warn('light shader changed, no paint:', at);
    L[which] = L[which].replace(at, () => code);
  };
  L.uniforms.paintT = {value: PAINT};
  // plain numbers and vectors are copied per material too: this one stays the same object
  (ART.value as any).clone = () => ART.value;
  L.uniforms.art = {value: ART.value};
  // very bright things keep their drawing instead of turning into white patches
  put(
    'fragmentShader',
    '#include <opaque_fragment>',
    'outgoingLight = min( outgoingLight, .84 + ( outgoingLight - .84 ) / ( 1. + max( outgoingLight - .84, 0. ) * 2.6 ) );\n#include <opaque_fragment>',
  );
  if (animeOn()) animeLight(L);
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
    '#include <common>\nuniform sampler2D paintT;uniform vec3 art;varying vec3 vArtP;varying vec3 vArtN;varying vec4 vEdge;float artGloss=0.;',
  );
  put(
    'fragmentShader',
    '#include <color_fragment>',
    `#include <color_fragment>
	#ifndef PLAINPAINT
	{
		vec3 aN = abs( vArtN );
		vec2 aU = aN.y > max( aN.x, aN.z ) ? vArtP.xz : ( aN.x > aN.z ? vArtP.zy : vArtP.xy );
		vec4 aT = texture2D( paintT, aU * .0082 * art.x );
		// brush strokes, and patches that lean warm or cool
		${animeOn() ? 'aT.rgb = mix( vec3( .5 ), aT.rgb, vec3( .3, .3, .45 ) );' : ''}
		diffuseColor.rgb *= 1. + ( aT.r - .5 ) * .5;
		diffuseColor.rgb *= mix( vec3( .9, .985, 1.1 ), vec3( 1.1, 1.015, .9 ), saturate( .5 + ( aT.b - .5 ) * 1.5 ) );
		if ( vEdge.w < .99 ) {
			// tanks: patches of a darker tone, sprayed on
			float aC = step( .5, vEdge.w );
			diffuseColor.rgb *= mix( vec3( 1. ), vec3( .6, .64, .66 ), aC * ${animeOn() ? '0.' : '1.'} * smoothstep( .5, .56, aT.b + ( aT.r - .5 ) * .22 ) );
			// chips and scratches, more of them on metal
			diffuseColor.rgb += ( aT.g - .5 ) * ( .05 + .3 * min( vEdge.w, .34 ) ) * .6;
			// worn edges: a light, ragged line
			float eD = min( vEdge.x, min( vEdge.y, vEdge.z ) ), eP = fwidth( eD ) + .0001;
			float eW = .8 + ( aT.r - .5 ) * 1.1 + ( aT.g - .5 ) * .9;
			float eK = ( 1. - smoothstep( eW - max( .35, eP ), eW + max( .15, eP * .5 ), eD ) ) * min( 1., 1.6 / eP );
			diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.42 + vec3( .1, .088, .062 ), eK * ${animeOn() ? '.5' : '.8'} );
			artGloss = ( aC > 0. ? .2 : vEdge.w ) * ( 1. + ( aT.r - .5 ) * 2. );
		}
	}
	#endif`,
  );
  L.fragmentShader = L.fragmentShader.replace('#include <lights_lambert_pars_fragment>', () =>
    (THREE.ShaderChunk as any).lights_lambert_pars_fragment.replace(
      'vec3 irradiance = dotNL * directLight.color;',
      `// round shapes keep a crisp light side, and the edge of the light turns warm before it goes cool
	float lit = dotNL * ( 1.36 - .36 * dotNL );
	vec3 irradiance = pow( vec3( lit ), vec3( .82, 1., 1.14 ) ) * directLight.color;
	float gl = saturate( dot( geometryNormal, normalize( directLight.direction + geometryViewDir ) ) );
	gl *= gl; gl *= gl; gl *= gl; gl *= gl;
	reflectedLight.directDiffuse += directLight.color * gl * artGloss * ${animeOn() ? '0.' : '.3'};`,
    ),
  );
  put(
    'fragmentShader',
    'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;',
    `vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#if NUM_DIR_LIGHTS > 0 && ! defined( PLAINPAINT )
	{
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
/** The open-air look: a surface is either in the light or out of it, with a short soft step between. Shade is bright and blue, never grey;
 *  whatever turns away from you catches a rim of sunlight. The brush strokes stay as a hint. */
const ANIME = `
	#if NUM_DIR_LIGHTS > 0
	{
		const vec3 W = vec3( .299, .587, .114 );
		vec3 raw = max( diffuseColor.rgb, vec3( .012 ) ), sunC = directionalLights[0].color * RECIPROCAL_PI;
		vec3 got = reflectedLight.directDiffuse / raw, sky = reflectedLight.indirectDiffuse / raw;
		float d = dot( got, W ) / max( dot( sunC, W ), .001 ), b = smoothstep( .2, .36, d );
		// paler and lighter than the paint in the pot
		vec3 alb = mix( vec3( dot( raw, W ) ), raw, 1.04 ) * .86 + .075;
		vec3 o = alb * ( sky * vec3( 1.22, 1.28, 1.36 ) + sunC * b * .84 );
		// lamps and fire, over and above the sun
		o += alb * max( got - sunC * 1.05, vec3( 0. ) ) * .8;
		#ifndef PLAINPAINT
		float rim = 1. - saturate( dot( normal, normalize( vViewPosition ) ) );
		float up = saturate( .3 + .7 * dot( normal, viewMatrix[1].xyz ) );
		o += smoothstep( .62, .7, rim ) * up * ( .35 + .65 * b ) * sunC * ( .16 + .34 * alb );
		#ifdef ARTGLOSS
		// one clear glint on metal instead of a soft shine
		vec3 hv = normalize( directionalLights[0].direction + normalize( vViewPosition ) );
		o += smoothstep( .955, .97, dot( normal, hv ) ) * b * artGloss * sunC * .9;
		#endif
		#endif
		outgoingLight = o + totalEmissiveRadiance;
	}
	#endif`;
function animeLight(L: any) {
  const at = 'outgoingLight = min( outgoingLight, .84';
  L.fragmentShader = (lite ? '' : '#define ARTGLOSS\n') + L.fragmentShader.replace(at, () => ANIME + '\n' + at);
}
/** for materials that paint themselves: the ground, the grass on it */
export function noPaint<T extends THREE.Material>(m: T): T {
  if (styleOn()) (m as any).defines = {...((m as any).defines ?? {}), PLAINPAINT: 1};
  return m;
}
/** the ground's own paint: a pattern for each kind of land, light and dark strokes instead of one flat colour, and the shadows of clouds */
export function paintGround(m: THREE.MeshLambertMaterial) {
  if (!styleOn()) return;
  noPaint(m);
  if (lite) (m as any).defines.ARTLITE = 1;
  m.map = null;
  m.onBeforeCompile = s => {
    s.uniforms.landT = {value: LANDT};
    if (lite) s.fragmentShader = 'uniform sampler2D paintT;uniform vec3 art;\n' + s.fragmentShader;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 land;varying vec4 vLand;varying vec2 vGP;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvLand=land;vGP=uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D landT;varying vec4 vLand;varying vec2 vGP;')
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
		${animeOn() ? '// broad patches with a clean edge\n\t\tk = ( smoothstep( .07, .13, k ) - smoothstep( .07, .13, -k ) ) * .2 + k * .3;' : ''}
		vec3 c = diffuseColor.rgb;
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
		diffuseColor.rgb *= mix( vec3( 1. ), vec3( .74, .8, .92 ), smoothstep( .56, .74, cl ) );
		#endif
	}`,
      );
  };
  m.customProgramCacheKey = () => 'artGround';
}
