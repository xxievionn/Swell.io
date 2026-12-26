// The dashboard at the bottom: a painted plate with your level, the name of your tank, its health and its XP, and a picture of it.
// The old single line is still there behind a switch (dash). It lives inside #bc, so it hides and shows with it.
import {drawTank} from './draw2d';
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
  lvl = 0;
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
  }
  // what a hit took stays pale for a moment, then drains
  trail = trail > f ? Math.max(f, trail - Math.max(0.08, (trail - f) * 2.6) * dt) : f;
  fill('dbHp', f);
  fill('dbTrail', trail);
  put('dbHpN', `${Math.min(Math.round(max), Math.ceil(Math.max(0, P.hp))).toLocaleString()} / ${Math.round(max).toLocaleString()}`);
  mark('low', f < 0.3);
  mark('mid', f >= 0.3 && f <= 0.5);
  mark('safe', !!P.shieldT && state.now < P.shieldT);
}
/** four times a second, with the rest of the display */
export function dash() {
  const P = state.P;
  if (seen.on !== dashOn()) document.body.classList.toggle('dash', (seen.on = dashOn()));
  if (!dashOn() || !alive() || !P) return;
  const top = P.lvl >= maxLvl(),
    lo = need(P.lvl),
    hi = need(P.lvl + 1),
    paint = myPaint();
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
  if (seen.pic !== P.cls + paint) {
    seen.pic = P.cls + paint;
    const c = $('dbPic') as HTMLCanvasElement,
      g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    drawTank(g, 62, 72, 33, P.cls, -0.5, -0.5, paint, -0.5, false);
  }
}
