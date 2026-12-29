import {$} from '../core/dom';
import {WORLD, clampW, rnd} from '../core/math';
import {maxLvl, need, pointsAt} from '../data/levels';
import {cam, state} from '../core/state';
import {CL} from '../data/guns';
import {capOf, maxHp} from '../data/stats';
import {SH} from '../data/world';
import {logEv} from './log';
import {TEL} from './telemetry';
import {bought, mkBot, setClass} from '../sim/tanks';
import {hud} from '../ui/hud';
import {renderStats} from '../ui/upgrades';
import {inRock} from '../world/cover';
import {skin} from '../world/crates';
import {CYCLE, dayTick} from '../world/daytime';
import {WXD} from '../world/cycle';
import {inRavine, nearBridge} from '../world/ravines';
import {BH, inWall} from '../world/walls';

export const dev = {god: false, one: false, freeze: false, speed: 1, noShapes: false, noBots: false, freezeTime: false, all: false};
/** everything that bends the rules goes back to normal */
export function devOff() {
  Object.assign(dev, {god: false, one: false, freeze: false, speed: 1, noShapes: false, noBots: false, freezeTime: false, all: false});
  for (const id of ['dGod', 'dOne', 'dFrz', 'dNoS', 'dNoB', 'dFrT', 'dAll']) $(id).checked = false;
  $('dSpd').value = '1';
  $('dWx').value = WXD.force = '';
}
/** its upgrades with only the prestige points in them */
const bare = (t: any): number[] => t.st.map((_: number, i: number) => t.pr?.[i] ?? 0);
export const alive = () => state.P && !state.P.dead;
export function setLevel(l) {
  if (!alive()) return;
  l = Math.max(1, Math.min(maxLvl(), l | 0));
  state.P.lvl = l;
  state.P.xp = need(l);
  let used = bought(state.P);
  if (used > pointsAt(l)) {
    state.P.st = bare(state.P);
    used = 0;
  }
  state.P.pts = pointsAt(l) - used;
  state.P.hp = maxHp(state.P);
  state.lastPts = -1;
  renderStats();
  hud();
}
export const putShape = (k, x, y) => {
  const K = SH[k];
  if (!state.ISL.onLand(x, y, K.r) || inRock(x, y, K.r) || inRavine(x, y, K.r + 20) || inWall(x, y, K.r)) return;
  const s = skin({sh: 1, k, x: clampW(x), y: clampW(y)});
  if (s.vkind !== 'crate' && nearBridge(s.x, s.y, K.r - 120)) return;
  state.shapes.push(
    skin({sh: 1, k, x: clampW(x), y: clampW(y), vx: 0, vy: 0, r: K.r, hp: K.hp, ang: rnd(0, 6.283), spin: 0.3, dead: false}),
  );
};

export function initPanel() {
  $('dTime').addEventListener('input', (e: any) => {
    const h = +e.target.value;
    state.clock = (((h - 6 + 24) % 24) / 24) * CYCLE;
    dayTick(0);
  });
  $('dWx').addEventListener('change', (e: any) => {
    WXD.force = e.target.value;
  });
  $('dFrT').addEventListener('change', (e: any) => {
    dev.freezeTime = e.target.checked;
  });
  [
    ['dGod', 'god'],
    ['dOne', 'one'],
    ['dFrz', 'freeze'],
    ['dNoS', 'noShapes'],
    ['dNoB', 'noBots'],
    ['dAll', 'all'],
  ].forEach(([i, k]) =>
    $(i).addEventListener('change', (e: any) => {
      dev[k] = e.target.checked;
    }),
  );
  $('dSpd').addEventListener('change', (e: any) => {
    dev.speed = +e.target.value;
  });
  $('dCls').innerHTML = [0, 1, 2, 3]
    .map(
      tr =>
        '<optgroup label="' +
        ['Start', 'Level 15', 'Level 30', 'Level 45'][tr] +
        '">' +
        Object.values(CL)
          .filter(n => n.t === tr)
          .map(n => '<option value="' + n.id + '">' + n.n + '</option>')
          .join('') +
        '</optgroup>',
    )
    .join('');
  document
    .querySelectorAll('[data-lv]')
    .forEach((b: any) => b.addEventListener('click', () => setLevel(b.dataset.lv === 'set' ? +$('dLv').value : +b.dataset.lv)));
  $('dMax').addEventListener('click', () => {
    if (!alive()) return;
    state.P.st = state.P.st.map((_, i) => capOf(state.P, i));
    state.P.pts = 0;
    state.P.hp = maxHp(state.P);
    renderStats();
  });
  $('dRes').addEventListener('click', () => {
    if (!alive()) return;
    state.P.st = bare(state.P);
    state.P.pts = pointsAt(state.P.lvl);
    state.P.hp = Math.min(state.P.hp, maxHp(state.P));
    renderStats();
  });
  $('dPts').addEventListener('click', () => {
    if (!alive()) return;
    state.P.pts += 10;
    renderStats();
  });
  $('dHeal').addEventListener('click', () => {
    if (alive()) state.P.hp = maxHp(state.P);
  });
  $('dCl').addEventListener('click', () => {
    if (!alive()) return;
    const id = $('dCls').value,
      ch = [];
    let c = id;
    while (c) {
      ch.unshift(c);
      c = CL[c].p[0];
    }
    state.P.path = ch;
    setClass(state.P, id);
    if (TEL.cur) TEL.cur.devCls = id;
    logEv('devEquip', id);
    hud();
  });
  $('dBot').addEventListener('click', () => {
    if (!alive()) return;
    const t = mkBot(Math.max(1, Math.min(maxLvl(), +$('dBotLv').value | 0)));
    const a = rnd(0, 6.283);
    t.x = clampW(state.P.x + Math.cos(a) * 600);
    t.y = clampW(state.P.y + Math.sin(a) * 600);
    t.ai.aggr = true;
    state.tanks.push(t);
  });
  $('dAlpha').addEventListener('click', () => {
    if (alive()) putShape(3, state.P.x + Math.cos(state.P.ang) * 450, state.P.y + Math.sin(state.P.ang) * 450);
  });
  $('dPent').addEventListener('click', () => {
    if (!alive()) return;
    for (let i = 0; i < 10; i++) {
      const a = rnd(0, 6.283),
        d = rnd(250, 500);
      putShape(2, state.P.x + Math.cos(a) * d, state.P.y + Math.sin(a) * d);
    }
  });
  $('dTp').addEventListener('click', () => {
    if (!alive()) return;
    state.P.x = WORLD / 2;
    state.P.y = WORLD / 2 + BH + 160;
    state.P.vx = state.P.vy = 0;
    state.P.ha = -Math.PI / 2;
    state.camYaw = -Math.PI / 2;
    state.camVel = 0;
    cam.x = state.P.x;
    cam.y = state.P.y;
  });
  $('dKill').addEventListener('click', () => {
    state.tanks = state.tanks.filter(t => !t.bot);
  });
  $('dClear').addEventListener('click', () => {
    state.shapes = [];
  });
}
