import {damage} from './combat';

export function fxTick(o, dt) {
  if (o.slowT > 0) o.slowT -= dt;
  if (o.burnT > 0) {
    o.burnT -= dt;
    damage(o, o.burnD * dt, o.burnS);
  }
}
