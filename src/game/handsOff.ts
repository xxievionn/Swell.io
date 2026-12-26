// Something bigger begins (SCRAPPED, the victory scene): whatever you had open over the game closes, or it would lie across it to the end.
import {$} from '../core/dom';
import {BM, mapToggle} from '../ui/bigMap';
import {cwClose} from '../ui/comms';
import {CT, ctClose} from '../ui/tree';
import {uwClose} from '../ui/upWheel';

export function handsOff() {
  if (CT.open) ctClose();
  // (without the way it shrinks away: the next picture is already the scene)
  CT.k = 0;
  uwClose();
  cwClose(false);
  if (BM.open) mapToggle(false);
  $('up').hidden = true;
}
