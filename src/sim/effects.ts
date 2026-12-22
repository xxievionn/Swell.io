import {net} from '../net/core';
import {damage} from './combat';

export function fxTick(o, dt) {
  if (o.slowT > 0) o.slowT -= dt;
  if (o.burnT > 0) {
    o.burnT -= dt;
    // whoever runs the thing works out its burning, no matter who lit it
    if (!o.rem) {
      net.allow = true;
      damage(o, o.burnD * dt, o.burnS);
      net.allow = false;
    }
  }
}
