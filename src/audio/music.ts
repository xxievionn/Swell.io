// The music of the title screen. To change the song, put another one in the place of src/assets/music/title.mp3: it plays from start to
// end and begins again. It fades out when a match begins and comes back with the title screen.
import song from '../assets/music/title.mp3';
import {set} from '../core/settings';
import {state} from '../core/state';

/** the song is mixed as loud as it goes: this brings it to where the fights are */
const SONG = 0.7;
let el: HTMLAudioElement | null = null,
  /** how loud it is on its way in or out, 0 to 1 */
  k = 0,
  playing = false,
  asked = 0,
  at = 0;
const loud = () => Math.max(0, Math.min(1, SONG * set.vol * (set.music ?? 1)));
/** nobody sits in a tank: the title screen, the garage and the pages around it */
const wanted = () => !state.P && !document.hidden && loud() > 0;

function start() {
  if (!el || playing || performance.now() - asked < 700) return;
  asked = performance.now();
  el.volume = 0;
  // before the first click or key a browser may say no. The first one asks again
  el.play().then(
    () => (playing = true),
    () => {},
  );
}
/** a click or a key has just come in, which is when a browser lets sound begin */
export function musicWake() {
  asked = 0;
  if (wanted()) start();
}
/** every frame. (By its own clock: the one of the game runs slower on a slow computer) */
export function musicTick() {
  if (!el) return;
  const t = performance.now(),
    dt = Math.min(0.5, (t - at) / 1000);
  at = t;
  const on = wanted();
  if (on && !playing) start();
  if (!playing) return;
  // slowly out under the loading screen, quicker in
  k = Math.max(0, Math.min(1, k + (on ? dt / 1.2 : -dt / (document.hidden ? 0.2 : 2.8))));
  el.volume = loud() * k * k;
  if (!k && !on) {
    el.pause();
    playing = false;
    // a match lay in between: from the top. Only looked away: go on
    if (state.P) el.currentTime = 0;
  }
}
export function initMusic() {
  try {
    el = new Audio(song);
    el.loop = true;
    el.preload = 'auto';
  } catch (e) {
    return;
  }
  for (const t of ['pointerup', 'keydown', 'touchend']) addEventListener(t, musicWake, {capture: true, passive: true});
  // the page no longer draws once it is hidden, so nothing would turn it down
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !playing) return;
    el!.pause();
    playing = false;
    k = 0;
  });
}
