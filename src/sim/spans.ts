// Bridges that can be shot down (Spencer, 2026-12-29: "make the bridges destructable"). Each is one of the heavy things of world/junk.ts, so
// a lobby agrees on it like on a car: here is only what is different about a bridge. Rules: docs/ravines.md
import {sfx} from '../audio/sfx';
import {hyp, rnd} from '../core/math';
import {state} from '../core/state';
import {fade, rad} from '../data/stats';
import {addTrauma} from '../render/camera';
import {collapse, rebuilt} from '../render/bridges';
import {chips} from '../render/dirt';
import {mapBridge} from '../ui/minimap';
import {deckZ} from '../world/height';
import {MADE} from '../world/junk';
import {bridgesNear} from '../world/nearby';

/** along the bridge and across it */
const at = (b: any, x: number, y: number): [number, number] => [(x - b.x) * b.nx + (y - b.y) * b.ny, (x - b.x) * b.tx + (y - b.y) * b.ty];
/** the bridges this blast reaches, and the share of its damage each one gets */
export function spansHit(s: any, R: number, hit: (b: any, k: number) => void): void {
  for (const v of bridgesNear(s.x, s.y, Math.min(R, 219)))
    for (const b of v.br) {
      if (b.hp == null || b.gone) continue;
      const [w, u] = at(b, s.x, s.y),
        dw = Math.max(0, Math.abs(w) - b.len / 2),
        du = Math.max(0, Math.abs(u) - b.w / 2),
        z = deckZ(b.deck, Math.max(-b.len / 2, Math.min(b.len / 2, w))),
        // (its legs count as well, all the way down)
        dz = s.z == null ? 0 : Math.max(0, s.z - z - 40),
        k = fade(Math.hypot(dw, du, dz), R);
      if (k <= 0) continue;
      if (state.now - (b.chipT ?? -9) > 0.1) {
        b.chipT = state.now;
        chips(s.x, s.y, s.z ?? z, MADE[b.kind][1], 5, 5, 0, 0, 0.8);
      }
      hit(b, k);
    }
}
/** It breaks. Whoever is on it is thrown to the nearer bank, and that landing costs as much as falling to the bottom would. (Everybody's own
 *  machine does this for its own tank, the host for the bots) */
export function spanDown(b: any, quiet: boolean): void {
  const D = b.deck,
    gap = (b.len - 110) / 1.3;
  if (!quiet)
    for (const t of state.tanks) {
      if (t.dead || t.rem || t.drop || Math.abs(t.x - b.x) > b.len || Math.abs(t.y - b.y) > b.len) continue;
      const [w, u] = at(b, t.x, t.y),
        bank = gap / 2 + rad(t) + 30,
        z = deckZ(D, Math.max(-b.len / 2, Math.min(b.len / 2, w)));
      if (Math.abs(u) > b.w / 2 + 10 || Math.abs(w) > gap / 2 || Math.abs((t.z || 0) - z) > 60) continue;
      const side = w < 0 ? -1 : 1,
        // (it flies for 1.3 seconds, and the air takes a sixth of its speed)
        go = (bank - Math.abs(w)) / 1.05;
      t.vx = b.nx * side * go;
      t.vy = b.ny * side * go;
      t.vz = 290;
      t.air = true;
      t.flung = state.now + 1.6;
      t.hop = false;
      t.offZ = (t.z || 0) + b.v.deep;
      if (t === state.P) addTrauma(0.6);
    }
  D.hole = gap / 2 - 40;
  mapBridge(b.v, b);
  collapse(b.v, b, quiet);
  if (quiet) return;
  const [stuff, cols] = MADE[b.kind];
  for (let i = 0; i < 5; i++) {
    const w = (i / 4 - 0.5) * gap * 0.8;
    chips(b.x + b.nx * w + rnd(-60, 60), b.y + b.ny * w + rnd(-60, 60), deckZ(D, w), cols, 12, 9, 0, 0, 1.4);
  }
  sfx.smash(b.x, b.y, stuff, 1);
  sfx.boom(b.x, b.y, 0.6);
  const P = state.P,
    d = P ? hyp(P.x - b.x, P.y - b.y) : 1e9;
  if (d < 900) addTrauma(0.3 * (1 - d / 900));
}
/** it stands there again */
export function spanUp(b: any): void {
  b.deck.hole = 0;
  mapBridge(b.v, b);
  rebuilt(b);
}
