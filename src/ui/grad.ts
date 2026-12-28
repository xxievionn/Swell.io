// The end of boot camp: what the sergeant makes of you, your numbers, and what there was no time to teach. And the way in, on the title screen.
import {$} from '../core/dom';
import {state} from '../core/state';
import {MORE, MORE_ALL} from '../data/sarge';
import {campBest, type Report} from '../game/camp';
import {me} from '../game/account';
import {playCamp} from '../game/session';
import {coarse} from '../input/devices';
import {sargeFace} from './sarge';
import {loadThen} from './loading';
import {leaveGame} from './pause';
import {goLandscape} from './screen';
import {sheet} from './brief';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const pair = (a: string, b: string, key = false) => {
  const d = document.createElement('div'),
    t = document.createElement('dt'),
    v = document.createElement('dd');
  if (key) t.append(Object.assign(document.createElement('kbd'), {textContent: a}));
  else t.textContent = a;
  v.textContent = b;
  d.append(t, v);
  return d;
};
export function gradShow(r: Report) {
  $('grT').textContent = r.title;
  $('grSay').textContent = r.says;
  $('grNum').replaceChildren(
    pair('Time', clock(r.secs)),
    pair(r.record ? 'New best' : 'Your best', clock(r.best)),
    pair('Shells fired', String(r.shots)),
    pair('Hits', r.shots ? Math.round((100 * r.hits) / r.shots) + '%' : '0%'),
  );
  $('grKeys').replaceChildren(...(coarse ? [] : MORE.map(([k, t]) => pair(k, t, true))), ...MORE_ALL.map(t => pair('', t)));
  campButton();
  sargeFace($('grPic') as unknown as HTMLCanvasElement);
  $('grad').hidden = false;
  $('grad').scrollTop = 0;
  $('grGo').focus({preventScroll: true});
}
/** the button on the title screen. Whoever is new here sees at once that it is meant for them */
export function campButton() {
  const best = campBest(),
    fresh = !best && me.secs < 600;
  $('cpGoS').textContent = best
    ? `Finished in ${clock(best)}. Go on, do it faster`
    : fresh
      ? coarse
        ? 'New here? Start here'
        : 'New here? Learn everything in two minutes'
      : 'The tutorial, with a very rude sergeant';
  $('cpGo').classList.toggle('new', fresh);
}
const begin = () => {
  if (!state.renderer) return;
  if (coarse && !document.fullscreenElement) goLandscape();
  sheet('');
  loadThen('camp', playCamp);
};
export function initGrad() {
  $('cpGo').addEventListener('click', begin);
  $('grAgain').addEventListener('click', begin);
  $('grLeave').addEventListener('click', () => leaveGame());
  // straight on to the page of the battle royale
  $('grGo').addEventListener('click', () => leaveGame(() => $('brGo').click()));
  campButton();
}
