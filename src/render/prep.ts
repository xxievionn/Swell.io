// Models that are sure to be needed are made ahead of time, one per frame on the title screen and one now and then while you play,
// so the first tank of a new class or the first crate of another land never costs a frame.
import {RIVALS} from '../data/rivals';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {PAL} from '../data/world';
import {xpLook} from '../world/obstacles';
import {richOn} from './bake';
import {SPECIAL} from '../data/finds';
import {RF} from './fast';
import {shapeMesh} from './obstacles';
import {prepClass, prepColor} from './tanks';

let todo: (() => void)[] | null = null;
export function prepTick(busy: boolean) {
  if (!RF.on || !richOn() || (busy && state.frameN % 20)) return;
  todo ??= [
    ...[...PAL, ...RIVALS.map(r => r.col)].map(c => () => prepColor(c)),
    ...Object.keys(CL).map(c => () => prepClass(c)),
    ...['desert', 'jungle', 'tundra', 'plains', 'beach'].flatMap(b =>
      [0, 1, 2].map(k => () => {
        const [kind, opts] = xpLook(b, k);
        shapeMesh(kind + JSON.stringify(opts), kind, opts);
      }),
    ),
    () => shapeMesh('depot{}', 'depot', {}),
    ...SPECIAL.slice(1).map(q => () => shapeMesh(q!.kind + JSON.stringify(q!.opts), q!.kind, q!.opts)),
  ];
  todo.shift()?.();
}
