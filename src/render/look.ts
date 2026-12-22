// Keeps the game's own look on current Three.js.
// Newer versions convert colours to a physical working space, divide light by pi and make lamps fall off like real ones.
// The art here was tuned by eye without any of that, so those steps are switched off or undone in this one place.
import * as THREE from 'three';

export const LIGHT = Math.PI; // light intensities are written as they always were, and multiplied by this

export function keepLook(renderer: THREE.WebGLRenderer) {
  THREE.ColorManagement.enabled = false;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const chunk = THREE.ShaderChunk as any,
    name = 'lights_pars_begin',
    a = chunk[name].indexOf('float getDistanceAttenuation(');
  if (a < 0 || chunk[name].includes('swellFalloff')) return;
  const b = chunk[name].indexOf('return distanceFalloff;', a),
    end = chunk[name].indexOf('}', b) + 1;
  chunk[name] =
    chunk[name].slice(0, a) +
    `float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) { // swellFalloff
	if ( cutoffDistance > 0.0 && decayExponent > 0.0 ) return pow( saturate( - lightDistance / cutoffDistance + 1.0 ), decayExponent );
	return 1.0;
}` +
    chunk[name].slice(end);
  skipDarkLights(chunk);
  quickShadows(chunk);
}
/** This engine works out light per pixel. Don't do it for lamps that are off, or look up the sun's shadow on faces turned away from it: the result is zero either way. */
function skipDarkLights(chunk: Record<string, string>) {
  const swap = (from: string, to: string) => {
    const n = chunk.lights_fragment_begin.split(from).length - 1;
    if (n !== 1) return console.warn('light shader changed, speed-up skipped:', from, n);
    chunk.lights_fragment_begin = chunk.lights_fragment_begin.replace(from, () => to);
  };
  const direct =
    'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  for (const [kind, list] of [
    ['pointLight', 'pointLights[ i ]'],
    ['spotLight', 'spotLights[ i ]'],
  ]) {
    const begin = `${kind} = ${list};`,
      a = chunk.lights_fragment_begin.indexOf(begin),
      b = chunk.lights_fragment_begin.indexOf(direct, a);
    if (a < 0 || b < 0) continue;
    const s = chunk.lights_fragment_begin,
      e = b + direct.length;
    chunk.lights_fragment_begin = `${s.slice(0, a)}${begin}\n\t\tif ( ${kind}.color != vec3( 0.0 ) ) {${s.slice(a + begin.length, e)}\n\t\t}${s.slice(e)}`;
  }
  swap(
    '( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap',
    '( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow( directionalShadowMap',
  );
}

/** The soft shadow edge reads five spots around each pixel. Three.js turns each spot with its own sine and cosine; turning them all at
 *  once lands on the same spots. When the three outer ones agree the pixel is plainly in or out of the shadow, and the rest are skipped.
 *  A radius of 0 (set by auto quality on slow computers) reads one spot. */
function quickShadows(chunk: Record<string, string>) {
  const name = 'shadowmap_pars_fragment',
    s = chunk[name],
    a = s.indexOf('float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;'),
    end = ') * 0.2;',
    b = s.indexOf(end, a);
  if (a < 0 || b < 0 || s.slice(a, b).split('vogelDiskSample(').length !== 6)
    return console.warn('shadow shader changed, speed-up skipped');
  const spot = (i: number) => {
    const r = Math.sqrt((i + 0.5) / 5),
      t = i * 2.399963229728653;
    return `texture( shadowMap, vec3( shadowCoord.xy + turn * vec2( ${(r * Math.cos(t)).toFixed(8)}, ${(r * Math.sin(t)).toFixed(8)} ), shadowCoord.z ) )`;
  };
  chunk[name] =
    s.slice(0, a) +
    `if ( shadowRadius < 0.01 ) shadow = texture( shadowMap, shadowCoord.xyz );
				else {
					float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2, sn = sin( phi ), cs = cos( phi );
					mat2 turn = mat2( cs * radius.x, sn * radius.y, - sn * radius.x, cs * radius.y );
					shadow = ${spot(2)} + ${spot(3)} + ${spot(4)};
					if ( shadow < 0.001 ) shadow = 0.0;
					else if ( shadow > 2.999 ) shadow = 1.0;
					else shadow = ( shadow + ${spot(0)} + ${spot(1)} ) * 0.2;
				}` +
    s.slice(b + end.length);
}
