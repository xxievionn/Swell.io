// Models that are sure to be needed are made ahead of time, one per frame on the title screen and one now and then while you play,
// so the first tank of a new class or the first crate of another land never costs a frame.
import {RIVALS} from '../data/rivals';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {BODIES, PAINTS} from '../data/cosmetics';
import {PAL} from '../data/world';
import {xpLook} from '../world/obstacles';
import {richOn} from './bake';
import {SPECIAL} from '../data/finds';
import {RF} from './fast';
import {shapeMesh} from './obstacles';
import {prepBody, prepClass, prepColor} from './tanks';

let todo: (() => void)[] | null = null;
export function prepTick(busy: boolean) {
  if (!RF.on || !richOn() || (busy && state.frameN % 20)) return;
  todo ??= [
    ...[PAL[2], ...PAINTS.map(p => p[0]), ...RIVALS.map(r => r.col)].map(c => () => prepColor(c)),
    ...BODIES.map((_, b) => () => prepBody(b)),
    ...Object.keys(CL).map(c => () => prepClass(c)),
    ...['desert', 'jungle', 'tundra', 'plains', 'beach'].flatMap(b =>
      [0, 1, 2].map(k => () => {
        const [kind, opts] = xpLook(b, k);
        shapeMesh(kind + JSON.stringify(opts), kind, opts);
      }),
    ),
    () => shapeMesh('depot{}', 'depot', {}),
    ...SPECIAL.filter(q => q && !q.own).map(q => () => shapeMesh(q!.kind + JSON.stringify(q!.opts), q!.kind, q!.opts)),
  ];
  todo.shift()?.();
}
