// The strip under the compass while something is going on: what, which way, how far, and how long is left.
import {howFar} from '../core/dist';
import {alarmHelp, alarmNow, alarmWords} from './alarm';
import {hyp} from '../core/math';
import {$} from '../core/dom';
import {state} from '../core/state';
import {maxHp} from '../data/stats';
import {alive} from '../dev/panel';
import {GLOW} from '../render/weather';
import {trucksLeft} from '../sim/convoy';
import {falling, raidersLeft} from '../sim/raid';
import {canHide, ship, spots} from '../sim/gunship';
import {HP, LAND, hillNow, news, type Happening} from '../sim/happenings';
import {landGoal, landWords} from '../sim/landEvents';
import {LANDS, isLand} from '../data/landEvents';
import {FLARE, PLANE, SPOTS} from '../data/finds';
import {LIGHT, RADIO, SPOT, discover, mastAt, masts, type Mast} from '../sim/finds';
import {POST, inCity, postAt, postName} from '../world/outposts';
import {holdsOn, oursNow, perText} from '../sim/hold';
import {HOT, hotOn, hotText} from '../sim/hotspots';
import {townAt} from '../world/towns';
import {inBase} from '../world/walls';
import {flashOSD} from './overlay';

const clock = (s: number) => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0');
function words(e: Happening, d: number): [string, string, boolean] {
  const km = howFar(d),
    left = clock(e.T - e.t),
    here = state.ISL.biomeAt(state.P.x, state.P.y) === e.bio;
  if (isLand(e.k)) {
    const [b, arrow] = landWords(e, km, left);
    return [LANDS[e.k].name, b, arrow];
  }
  if (e.k === 'drop') return ['Supply drop', e.landed ? `${km} · ${left}` : `${km} · lands in ${Math.max(1, Math.ceil(LAND - e.t))}`, true];
  if (e.k === 'boss') {
    const b = state.tanks.find((t: any) => t.boss && !t.dead);
    return ['Warlord', km + (b ? ` · ${Math.max(1, Math.round((100 * b.hp) / maxHp(b)))}% health` : ''), true];
  }
  if (e.k === 'convoy') {
    const n = trucksLeft().length;
    return ['Supply convoy', `${km} · ${n} ${n === 1 ? 'truck' : 'trucks'} left`, true];
  }
  if (e.k === 'raid') {
    const n = raidersLeft(e),
      f = falling(e);
    return [
      `${POST[postAt(e.x, e.y)?.kind ?? 'farm'].name} under attack`,
      `${km} · ${f ? (f > 18 ? `falls in ${clock(f)}` : `falls in ${f} s`) : n ? `${n} ${n === 1 ? 'tank' : 'tanks'} left` : 'hold on'}`,
      d > 400,
    ];
  }
  if (e.k === 'gunship') {
    const b = ship(),
      how = b && canHide() && d < 1400 ? (spots(b, state.P) ? ' · sees you' : ' · can’t see you') : '';
    return ['Gunship', km + how + (b ? ` · ${Math.max(1, Math.round((100 * b.hp) / maxHp(b)))}% health` : ''), true];
  }
  if (e.k === 'rush') return ['Crate rush', `${e.bio} · double XP · ${left}`, !here];
  if (e.k === 'plane') return ['Cargo plane', `${km} · ${e.t < PLANE.fly ? 'overhead' : `crates on the ground · ${left}`}`, true];
  if (e.k === 'bounty')
    return state.P.mark ? ['Bounty on you', `stay alive · ${left}`, false] : ['Bounty', `${km} · 3× XP · ${left}`, true];
  if (e.k === 'runner') return ['Golden crate', `${km} · ${left}`, true];
  if (e.k === 'herd')
    return ['Runaway crates', `${km} · ${HP.loot.length ? HP.loot.filter((s: any) => !s.dead).length + ' left · ' : ''}${left}`, true];
  if (e.k === 'season') return ['Open season', `tanks pay double XP · ${left}`, false];
  if (e.k === 'hill') {
    const h = hillNow(state.P);
    return [
      'Hold the hill',
      h === 'in'
        ? `XP for you · ${left}`
        : h === 'shared'
          ? 'somebody else is in here'
          : h === 'done'
            ? 'you have it all'
            : `${km} · ${left}`,
      !h,
    ];
  }
  if (e.k === 'twister') return ['Tornado', `${km} · ${left}`, true];
  if (e.k === 'meteor') return ['Meteor shower', `${km} · ${left}`, d > 1500];
  return ['Storm', `clears in ${left}`, false];
}
/** the mast you could drive to */
function closest() {
  let b: Mast | null = null,
    m = 4000;
  for (const q of masts) {
    const d = hyp(q.x - state.P.x, q.y - state.P.y);
    if (q.left > 0 && d < m) ((m = d), (b = q));
  }
  return b;
}
const sending = (m: Mast, d: number): [string, string, boolean] => {
  const n = SPOT[m.k][1],
    s = Math.ceil(m.left);
  if (m.k === LIGHT) return [n, `${howFar(d)} · ${s} to go · ${clock(FLARE.T - m.t)}`, true];
  if (d >= SPOTS[m.k].R) return [n, `${howFar(d)} · ${m.k === RADIO ? 'park there for XP' : 'park there to dig it out'}`, true];
  return [n, m.k === RADIO ? `stay here · ${s} s of XP left` : `stay here · ${s} s to dig`, false];
};
let where = -1,
  textT = 0,
  shown = 0;
export function eventBar() {
  const al = alarmNow(),
    // at a radio mast that comes first, and it is there when nothing else is on
    at = !al && alive() ? (mastAt(state.P) ?? (HP.now ? null : closest())) : null,
    e: any = al
      ? {k: 'raid', id: 1000 + al.p.i, x: al.p.x, y: al.p.y, t: al.t}
      : at
        ? {k: SPOT[at.k][0], id: 2000 + at.id, x: at.x, y: at.y, t: 99}
        : HP.now,
    el = $('evt'),
    on = !!e && alive() && !state.paused;
  if (el.hidden === on) {
    el.hidden = !on;
    if (!on) document.body.classList.remove('evnew');
  }
  if (!alive()) {
    where = -1;
    return;
  }
  // say the name when you reach an outpost
  const p = postAt(state.P.x, state.P.y, 120),
    // (or a town, or the main base)
    q = p ? null : townAt(state.P.x, state.P.y, -120),
    base = !p && !q && hotOn() && inBase(state.P.x, state.P.y),
    w = p ? p.i : q ? 5000 + q.i : base ? 6000 : -1;
  // (from the air it is too early for that)
  if (w !== where && !state.P.drop) {
    where = w;
    if (p)
      flashOSD(
        (discover(p.i) ? 'DISCOVERED · ' : '') +
          postName(p).toUpperCase() +
          (p.kind === 'medic' ? ' · PARK ON THE PAD TO HEAL' : '') +
          (inCity(p) && holdsOn() && perText(p) && !oursNow(p.i) ? ` · HOLD IT FOR ${perText(p)}` : ''),
        '#e8a736',
      );
    else if (q)
      flashOSD(
        (discover('town' + q.i) ? 'DISCOVERED · ' : '') +
          q.name.toUpperCase() +
          (hotOn() ? ` · ${hotText(HOT.town)}` : ' · CLIMB A TOWER, SHOOT FURTHER'),
        '#e8a736',
      );
    else if (base) flashOSD(`MAIN BASE · ${hotText(HOT.base)}`, '#e8a736');
  }
  if (!on) return;
  const to = !al && !at && isLand(e.k) ? landGoal(e) : e,
    dx = to.x - state.P.x,
    dy = to.y - state.P.y,
    now = performance.now();
  if (now - textT > 200 || shown !== e.id) {
    textT = now;
    shown = e.id;
    const [a, b, arrow] = al ? alarmWords(al, hyp(dx, dy)) : at ? sending(at, hyp(dx, dy)) : words(e, hyp(dx, dy));
    $('evtN').textContent = a;
    $('evtT').textContent = b;
    $('evtA').hidden = !arrow;
    el.style.setProperty('--ev', GLOW[e.k]);
    // (an event you have already heard of doesn't start over when the alarm is over)
    const fresh = e.t < 6;
    el.classList.toggle('new', fresh);
    document.body.classList.toggle('evnew', fresh);
    if (fresh) $('evtS').textContent = al ? alarmHelp(al) : news(e);
  }
  $('evtA').style.transform = `rotate(${(Math.atan2(dy, dx) - state.camYaw - Math.PI / 2).toFixed(3)}rad)`;
}
