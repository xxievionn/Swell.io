// The dashboard at the bottom: a painted plate with your level, the name of your tank, its health and its XP, and a picture of it.
// The old single line is still there behind a switch (dash). It lives inside #bc, so it hides and shows with it.
import {drawTank} from './draw2d';
import {type Mood, drawPortrait, drawnOn, portrait} from './portrait';
import {myPaint} from '../data/cosmetics';
import {$} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {maxLvl, need} from '../data/levels';
import {maxHp} from '../data/stats';
import {alive} from '../dev/panel';
import {allBoost, boostText} from '../sim/hold';
import {hotText, hotXp} from '../sim/hotspots';
import {pres} from '../sim/prestige';
import {baseBarOn} from './baseBar';

export const dashOn = () => set.dash !== false;
const num = (n: number) => Math.floor(n).toLocaleString();
/** what each part shows now: the page is only touched when that changes */
const seen: Record<string, string | number | boolean> = {};
function put(id: string, v: string) {
  if (seen[id] !== v) $(id).textContent = seen[id] = v;
}
function fill(id: string, f: number) {
  const v = Math.round(Math.max(0, Math.min(1, f)) * 1000) / 1000;
  if (seen[id] !== v) $(id).style.transform = `scaleX(${(seen[id] = v)})`;
}
function show(id: string, on: boolean) {
  if (seen[id + '?'] !== on) $(id).hidden = !(seen[id + '?'] = on);
}
function mark(c: string, on: boolean) {
  if (seen['.' + c] !== on) $('dash').classList.toggle(c, (seen['.' + c] = on));
}

let who: any = null, // whose numbers these are: a new tank starts without a trail of lost health
  trail = 1,
  lvl = 0,
  hpWas = 0,
  hitT = 0; // how much longer the picture shows the blow
/** the picture of your tank: well, just hit, or nearly destroyed */
function face() {
  const P = state.P!,
    paint = myPaint(),
    on = drawnOn(),
    mood: Mood = !on || (hitT <= 0 && !seen['.low']) ? 'ok' : hitT > 0 ? 'hit' : 'low',
    key = P.cls + paint + mood + on;
  if (seen.pic === key) return;
  const c = $('dbPic') as HTMLCanvasElement,
    g = c.getContext('2d')!;
  if (seen.picOf !== P.cls + paint + on) {
    seen.picOf = P.cls + paint + on;
    c.width = on ? 256 : 138;
    c.height = on ? 256 : 126;
    // the other two are painted now, one at a time, and not in the moment a shell lands
    if (on) (['hit', 'low'] as Mood[]).forEach((m, i) => setTimeout(() => portrait(P.cls, paint, m), 120 + i * 160));
  }
  seen.pic = key;
  mark('drawn', on);
  g.clearRect(0, 0, c.width, c.height);
  if (on) drawPortrait(g, 128, 128, 256, P.cls, paint, mood);
  else drawTank(g, 62, 72, 33, P.cls, -0.5, -0.5, paint, -0.5, false);
}
/** every frame: health has to answer at once */
export function dashTick(dt: number) {
  const P = state.P;
  if (!dashOn() || !alive() || !P) return;
  const max = maxHp(P),
    f = Math.max(0, Math.min(1, P.hp / max));
  if (who !== P) {
    who = P;
    trail = f;
    lvl = P.lvl;
    hpWas = P.hp;
    hitT = 0;
  }
  // (a hundredth at least: standing in a fire is not a blow every frame)
  if (P.hp < hpWas - max * 0.01) hitT = 0.42;
  else hitT -= dt;
  hpWas = P.hp;
  mark('ouch', hitT > 0);
  // what a hit took stays pale for a moment, then drains
  trail = trail > f ? Math.max(f, trail - Math.max(0.08, (trail - f) * 2.6) * dt) : f;
  fill('dbHp', f);
  fill('dbTrail', trail);
  put('dbHpN', `${Math.min(Math.round(max), Math.ceil(Math.max(0, P.hp))).toLocaleString()} / ${Math.round(max).toLocaleString()}`);
  mark('low', f < 0.3);
  mark('mid', f >= 0.3 && f <= 0.5);
  mark('safe', !!P.shieldT && state.now < P.shieldT);
  face();
}
/** four times a second, with the rest of the display */
export function dash() {
  const P = state.P;
  if (seen.on !== dashOn()) document.body.classList.toggle('dash', (seen.on = dashOn()));
  if (!dashOn() || !alive() || !P) return;
  const top = P.lvl >= maxLvl(),
    lo = need(P.lvl),
    hi = need(P.lvl + 1);
  put('dbLv', String(P.lvl));
  mark('long', P.lvl > 99);
  put('dbName', CL[P.cls].n);
  put('dbScore', num(P.xp));
  put('dbNext', top ? 'Max level' : `${Math.max(0, Math.ceil(hi - P.xp)).toLocaleString()} XP to level ${P.lvl + 1}`);
  fill('dbXp', top ? 1 : (P.xp - lo) / (hi - lo));
  show('dbPres', pres.n > 0);
  put('dbPres', '★ ' + pres.n);
  const hot = hotXp(P.x, P.y);
  show('dbHot', hot !== 1);
  put('dbHot', hotText(hot));
  // (the bar of bases at the top says it already, when it is there)
  show('dbBoost', allBoost() > 1 && !baseBarOn());
  put('dbBoost', boostText());
  if (who === P && P.lvl > lvl) {
    const c = $('dash').classList;
    c.remove('up');
    void $('dash').offsetWidth;
    c.add('up');
  }
  lvl = P.lvl;
}
