// When something goes wrong: write it down for the developer, and tell the player instead of leaving a dead screen.
import {$, freeMouse} from '../core/dom';
import {loadOff} from '../ui/loading';
import {LOG, flushLog, logEv} from '../dev/log';

const text = (e: any) => String(e?.stack || e?.message || e).slice(0, 600);
let told = 0;
export function oops(e: any, now = false) {
  console.error(e);
  if (told++ > 12) return;
  logEv('err', text(e));
  if (now) void flushLog();
}
export function trouble(what: string, e?: any) {
  oops(e ?? what);
  LOG.ev.push({t: 0, e: 'stopped', v: what});
  void flushLog();
  loadOff();
  const m = $('bootMsg');
  m.replaceChildren(document.createTextNode(what + ' '));
  const b = document.createElement('button');
  b.textContent = 'Reload';
  b.onclick = () => location.reload();
  m.append(b);
  if (e) {
    const s = document.createElement('small');
    s.textContent = String(e?.message || e).slice(0, 200);
    m.append(s);
  }
  document.body.classList.remove('ready');
  document.body.classList.add('stuck');
  freeMouse();
}
export function initTrouble() {
  addEventListener('error', e => e.error && oops(e.error));
  addEventListener('unhandledrejection', e => oops(e.reason));
}
