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
