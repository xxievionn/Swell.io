// The numbers of this game and of your account, for the menu.
import {state} from '../core/state';
import {CL} from '../data/guns';
import {TEL} from '../dev/telemetry';
import {say} from '../data/deeds';
import {me, rankOf} from '../game/account';
import {careerStrip, sillyStats} from './deeds';
import {net} from '../net/core';
import {allBoost, forts, held} from '../sim/hold';
import {pres} from '../sim/prestige';

const n = (v: number) => Math.floor(v).toLocaleString();
const clock = (s: number) =>
  (s >= 3600 ? Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : String(Math.floor(s / 60))) +
  ':' +
  String(Math.floor(s % 60)).padStart(2, '0');
const row = (k: string, v: string | number) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
const list = (h: string, rows: string[]) => `<section class="stL"><h3>${h}</h3><dl>${rows.join('')}</dl></section>`;
/** `over`: next to the page at the end, about the tank that has just been lost */
export function statsPage(over = false): string {
  const P = state.P,
    c: any = TEL.cur ?? (over ? TEL.runs[TEL.runs.length - 1] : null);
  if (!P) return '';
  const cell = (v: string | number, t: string) => `<div><b>${v}</b><span>${t}</span></div>`,
    all = forts().length,
    boost = Math.round((allBoost() - 1) * 100);
  let h =
    (over ? '' : careerStrip()) +
    `<section class="brR">${cell(P.lvl + (pres.n ? `<small> P${pres.n}</small>` : ''), 'level')}${cell(n(P.xp), 'score')}${
      all ? cell(`${held()}<small>/${all}</small>`, 'bases') : ''
    }${boost ? cell(`+${boost}<small>%</small>`, 'XP') : ''}</section>`;
  if (c) {
    const by = (k: string) => c.kills.filter((q: any) => q.kind === k).length,
      hits = c.hits.tank + c.hits.soldier + c.hits.crate,
      xp = [
        ['tanks', c.xp.tank, '#e8705a'],
        ['crates', c.xp.crate, '#e8a736'],
        ['soldiers', c.xp.soldier, '#8ec07a'],
      ] as [string, number, string][],
      sum = xp.reduce((a, q) => a + q[1], 0);
    h += list('This tank', [
      row('Gun', CL[P.cls].n),
      row('Time', clock(c.dur)),
      row('Tanks destroyed', by('tank')),
      row('Crates and drops', by('crate')),
      row('Soldiers', by('soldier')),
      row('Streak', P.streak || 0),
      row('Driven', say('mi', c.dist / 10)),
      row('Shots fired', n(c.shots)),
      row('Hits', c.shots ? Math.min(100, Math.round((hits / c.shots) * 100)) + '%' : '–'),
      row('Damage dealt', n(c.dmgOut.tank + c.dmgOut.soldier + c.dmgOut.crate)),
      row('Damage taken', n(c.dmgIn.tank + c.dmgIn.soldier + c.dmgIn.crate + (c.dmgIn.other || 0))),
      ...(net.on ? [row('In this lobby', `${net.kills} destroyed, lost ${net.deaths}`)] : []),
    ]);
    if (sum > 0)
      h += `<section class="stX"><h3>Where your XP came from</h3><p>${xp
        .map(q => `<i style="width:${((q[1] / sum) * 100).toFixed(1)}%;background:${q[2]}"></i>`)
        .join('')}</p><small>${xp
        .filter(q => q[1] > 0)
        .map(q => `<span style="--c:${q[2]}">${Math.round((q[1] / sum) * 100)}% ${q[0]}</span>`)
        .join('')}</small></section>`;
  }
  if (over) return h;
  h += sillyStats();
  if (me.pres) h += list('Your account', [row('Prestige rank', `${rankOf(me.pres)} ★${me.pres}`)]);
  return h;
}
