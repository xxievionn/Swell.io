// Red vs Blue: the truck that brings new soldiers to the main base. It comes through a gate, up onto the platform, lets four men out and
// leaves by the next gate. Stopped on the way it brings nobody, and drops its load like every supply truck. When it comes: reliefTruck() in war.ts.
import {WORLD, hyp} from '../core/math';
import {WAR, WB, teamOwn} from '../core/war';
import {state} from '../core/state';
import {TRUCK} from '../data/guns';
import {PAL} from '../data/world';
import {maxHp} from '../data/stats';
import {FOOT, LOW, MID} from '../world/fortress';
import {nearest} from '../world/live';
import {BH} from '../world/walls';
import {even} from './convoy';
import {crewMan} from './guards';
import {mkTank, setClass} from './tanks';

const C = WORLD / 2,
  /** the free ring round the cover on the platform */
  // (functions: this file is read before the ones with the sizes)
  ring = () => MID - 180,
  far = () => BH + 1900,
  STAND = 2.2;
let trucks: any[] = [];
export const endTrucks = () => {
  // (one that is on the platform or on its way there turns into one that is leaving)
  for (const t of trucks) t.ai.out = true;
};
/** through this gate: for a team the one on its own side, the army's from anywhere */
export function sendTruck(own: number) {
  const team = teamOwn(own),
    q = team ? Math.round(WAR.at[team] / (Math.PI / 2)) : Math.floor(Math.random() * 4),
    turn = Math.random() < 0.5 ? 1 : -1,
    dir = (k: number) => [Math.round(Math.cos((k * Math.PI) / 2)), Math.round(Math.sin((k * Math.PI) / 2))],
    [ax, ay] = dir(q),
    [bx, by] = dir(q + turn),
    at = (a: number, b: number): [number, number] => [C + ax * a + bx * b, C + ay * a + by * b],
    RING = ring(),
    FAR = far(),
    path = even([at(FAR, 0), at(FOOT + 60, 0), at(RING, 0), at(RING, RING), at(0, RING), at(0, FOOT + 60), at(0, FAR)], 60),
    t: any = mkTank(true, 60, 'Reinforcements');
  setClass(t, TRUCK);
  t.st = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  t.hp = maxHp(t);
  t.team = team;
  t.col = PAL[2];
  [t.x, t.y] = [t.ox, t.oy] = path[0];
  t.z = null;
  t.ang = t.ha = Math.atan2(C - t.y, C - t.x);
  Object.assign(t.ai, {path, pi: 1, lane: true, side: own, stand: 0});
  state.tanks.push(t);
  trucks.push(t);
}
/** host, four times a second */
export function truckTick(dt: number) {
  if (!trucks.length) return;
  trucks = trucks.filter(t => !t.dead);
  for (const t of trucks) {
    const ai = t.ai,
      up = (t.z || 0) > LOW - 12 && Math.max(Math.abs(t.x - C), Math.abs(t.y - C)) < ring() + 60;
    if (!ai.out && up) {
      ai.halt = true;
      if ((ai.stand += dt) > STAND) {
        const a = t.ha ?? t.ang;
        for (let i = 0; i < WB.main.crew; i++)
          crewMan(
            ai.side,
            t.x + Math.cos(a) * (i * 34 - 50) - Math.sin(a) * (i % 2 ? 62 : -62),
            t.y + Math.sin(a) * (i * 34 - 50) + Math.cos(a) * (i % 2 ? 62 : -62),
          );
        ai.out = true;
      }
    } else if (ai.out) ai.halt = false;
    // gone again, once nobody is near enough to miss it
    if (ai.pi >= ai.path.length && (nearest(t.x, t.y) > 2600 || hyp(t.vx, t.vy) < 5)) t.dead = true;
  }
}
/** this machine runs the world from now on: whatever truck is out there drives away */
export function adoptTrucks() {
  trucks = [];
  for (const t of state.tanks) if (t.cls === TRUCK && !t.dead) t.dead = true;
}
