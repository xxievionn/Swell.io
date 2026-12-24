// Is the new art style on? Models and colours are built while the game's files load, so this looks at the saved settings itself and needs
// no other file. Fixed for the visit: changing the switch reloads the page.
function saved() {
  try {
    const o = JSON.parse(localStorage.getItem('swell.set') || '{}');
    return o.style !== false && o.rich !== false;
  } catch {
    return true;
  }
}
let chosen: boolean | undefined;
export function styleOn() {
  return (chosen ??= saved());
}
