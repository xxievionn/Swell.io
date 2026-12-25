// The victory scene for Free Island, ready for the day this mode or one built on it can be won. **Nothing calls it**: Free Island has no way to
// win (Spencer, 2026-12-25: keep it as a file that can't be triggered, for a new mode later). To use it, call islandWin() when it is decided.
// `after` runs when the scene is over. It ends nothing: you play on where you were (`victory(..., true)`), so a mode that ends has to do that
// itself, the way the battle royale (ui/royale.ts) and red against blue (ui/war.ts) do.
import {state} from '../core/state';
import {grouped} from '../net/core';
import {forts} from '../sim/hold';
import type {Won} from '../ui/win';
import {victory} from './victory';

const triumph = (): Won => ({
  top: 'Free Island',
  sub: grouped() ? 'The island is your team’s' : 'The island is yours',
  col: '#ff7a2f',
  stats: [
    ['Bases', forts().length],
    ['Destroyed', state.P.streak || 0],
    ['Level', state.P.lvl],
  ],
});
export const islandWin = (after: () => void = () => {}) => victory(triumph(), after, true);
