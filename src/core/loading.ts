// The loading screens: whether one is up, and how long they last. What they look like is in ui/loading.ts.
import {set} from './settings';

export const LOAD = {
  /** a loading screen covers the game */
  on: false,
  /** how long one lasts, in seconds */
  last: 5,
};
/** scripts that test the game go straight on, unless they ask for loading screens with `window.__loads = 1` */
export const loadsOn = () => set.loads !== false && (!navigator.webdriver || !!(window as any).__loads);
/** the time a loading screen takes from a choice that everybody makes at the same moment */
export const loadTime = () => (loadsOn() ? LOAD.last : 0);
