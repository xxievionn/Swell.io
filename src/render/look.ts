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
}
