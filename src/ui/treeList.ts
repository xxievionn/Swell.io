import {$} from '../core/dom';
import {state} from '../core/state';
import {CL, tierAt, tiers} from '../data/guns';
import {myPaint} from '../data/cosmetics';
import {drawTank} from './draw2d';
import {hud} from './hud';
import {closePops} from './pops';

// ---------- evolution tree ----------
export function reachable(id, cur) {
  return CL[id].p.some(p => p === cur || (CL[p].t > CL[cur].t && reachable(p, cur)));
}
export function treeState(id) {
  const cur = state.P.cls,
    c = CL[cur],
    can = c.t < tierAt(state.P.lvl);
  return state.P.path.includes(id) ? 'own' : can && c.k.includes(id) ? 'now' : CL[id].t > c.t && reachable(id, cur) ? 'open' : 'closed';
}
export function openTreeOld() {
  if (!state.P || state.P.dead) return;
  state.paused = true;
  closePops();
  $('tree').hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
  const cur = state.P.cls,
    c = CL[cur],
    can = c.t < tierAt(state.P.lvl);
  $('trTitle').textContent = can ? 'Evolve your gun' : c.t >= 3 ? c.n + ' · final form' : 'Class tree';
  $('trSub').textContent = can
    ? 'You are ' + c.n + '. Skipped branches may close off.'
    : c.t >= 3
      ? 'Every upgrade path is complete.'
      : 'Next evolution at level ' + tiers()[c.t] + '.';
  $('path').innerHTML =
    state.P.path
      .map(
        (id, i) =>
          (i ? '<li class="sep" aria-hidden="true">›</li>' : '') + '<li class="' + (id === cur ? 'cur' : '') + '">' + CL[id].n + '</li>',
      )
      .join('') +
    (c.t < 3
      ? '<li class="sep" aria-hidden="true">›</li><li class="next">' + (can ? 'Pick below' : 'Level ' + [20, 30, 40][c.t]) + '</li>'
      : '');
  $('choices').innerHTML = can
    ? c.k
        .map((id, i) => {
          const n = CL[id];
          return (
            '<button class="ch" style="--d:' +
            i * 0.06 +
            's" data-id="' +
            id +
            '"><canvas width="184" height="184" data-c="' +
            id +
            '"></canvas><strong>' +
            n.n +
            '</strong><span>' +
            n.d +
            '</span><small>' +
            (n.k.length ? 'Leads to ' + n.k.map(k => CL[k].n).join(', ') : 'Final form') +
            '</small></button>'
          );
        })
        .join('')
    : '';
  $('choices')
    .querySelectorAll('canvas')
    .forEach((cn: any) => {
      const g = cn.getContext('2d');
      drawTank(g, 92, 92, 33, cn.dataset.c, -0.5, -0.5, myPaint(), -0.5, true);
    });
  $('later').textContent = can ? 'Later' : 'Close';
  drawAhead();
}
export let showClosed = false;
export function drawAhead() {
  const cur = state.P.cls,
    ct = CL[cur].t;
  const cols = [1, 2, 3].map(tr => {
    const all = Object.values(CL).filter(n => n.t === tr);
    const vis = all.filter(n => {
      const st = treeState(n.id);
      return showClosed || st !== 'closed';
    });
    const body = vis.length
      ? '<ul>' +
        vis
          .map(n => {
            const st = treeState(n.id);
            return '<li class="' + st + '">' + n.n + (st === 'closed' ? '' : '<small>' + n.d + '</small>') + '</li>';
          })
          .join('') +
        '</ul>'
      : '<p class="none">' + (tr <= ct ? 'Done' : 'Nothing left') + '</p>';
    return '<div class="col"><h4>Level ' + [0].concat(tiers())[tr] + '</h4>' + body + '</div>';
  });
  $('cols').innerHTML = cols.join('');
  const closed = Object.keys(CL).filter(id => treeState(id) === 'closed' && CL[id].t > 0).length;
  $('showClosed').textContent = showClosed ? 'Hide closed' : 'Show closed (' + closed + ')';
  $('showClosed').setAttribute('aria-pressed', showClosed);
}
export function closeTreeOld() {
  $('tree').hidden = true;
  state.paused = false;
  hud();
}

export function initTreeList() {
  $('showClosed').addEventListener('click', () => {
    showClosed = !showClosed;
    drawAhead();
  });
}
