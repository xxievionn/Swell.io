// Is the new art style on? Models and colours are built while the game's files load, so this looks at the saved settings itself and needs
// no other file. Fixed for the visit: changing the switch reloads the page.
function saved(...keys: string[]) {
  try {
    const o = JSON.parse(localStorage.getItem('swell.set') || '{}');
    return keys.every(k => o[k] !== false);
  } catch {
    return true;
  }
}
let chosen: boolean | undefined, open: boolean | undefined;
export function styleOn() {
  return (chosen ??= saved('style', 'rich'));
}
/** the open-air look on top of it: two tones of light, a bright rim, pale colours, tall grass in the wind, white curling explosions */
export function animeOn() {
  return (open ??= styleOn() && saved('anime'));
}
