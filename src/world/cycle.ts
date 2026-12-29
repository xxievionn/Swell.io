// The weather cycle. Fronts move over the island one after the other: clear, clouds gather, it rains, it clears up. In the desert the same front
// brings dust. The snow lands have a rhythm of their own, and there it snows more often than not.
// Nothing here is random while you play: the number of the island and the clock say everything, so every machine in a lobby has the same weather
// and nothing has to be sent but the clock (net/sync.ts). docs/weather.md
import {CAMP} from '../core/camp';
import {set} from '../core/settings';
import {state} from '../core/state';
import {DAY, WEATHER_SPAN} from './daytime';

/** fronts and snowfalls until the weather comes round again */
export const FRONTS = 10,
  FALLS_OF_SNOW = 21;
export interface Air {
  /** each from 0 to 1. cover: clouds in front of the sun, bolts: thunder and lightning */
  cover: number;
  rain: number;
  dust: number;
  snow: number;
  bolts: number;
}
export type Forced = '' | 'clear' | 'clouds' | 'rain' | 'thunder' | 'snow';
/** dev tools: the same weather all the time */
export const WXD = {force: '' as Forced};
/** the state of the sky over the whole island, before the lands make something of it */
export const FRONT = {cover: 0, wet: 0, bolts: 0, snow: 0};

const dice = (n: number, k: number) => {
  const s = Math.sin((state.seed % 9973) * 12.9898 + n * 78.233 + k * 37.719) * 43758.5453;
  return s - Math.floor(s);
};
/** 0 before a, up to 1 within `up` seconds, down again within `down` seconds before b */
const spell = (t: number, a: number, b: number, up: number, down: number) => {
  const k = Math.max(0, Math.min(1, (t - a) / up, (b - t) / down));
  return k * k * (3 - 2 * k);
};
/** what the sky does at this time of the clock */
export function frontAt(clock: number) {
  // (every island starts somewhere else in it)
  const t = (((clock + dice(0, 1) * WEATHER_SPAN) % WEATHER_SPAN) + WEATHER_SPAN) % WEATHER_SPAN,
    L = WEATHER_SPAN / FRONTS,
    i = Math.floor(t / L),
    u = t - i * L,
    // one front in ten passes without rain, three bring a thunderstorm
    kind = (i + Math.floor(dice(0, 2) * FRONTS)) % FRONTS,
    a = 95 + 70 * dice(i, 3), // the first drops
    b = a + 70 + 45 * dice(i, 4), // the last ones
    dry = kind === 3,
    loud = kind === 0 || kind === 4 || kind === 7,
    hard = dry ? 0 : loud ? 1 : 0.45 + 0.4 * dice(i, 5),
    S = WEATHER_SPAN / FALLS_OF_SNOW,
    j = Math.floor(t / S),
    v = t - j * S,
    p = 22 + 30 * dice(j, 6); // the pause
  return {
    cover: spell(u, a - 65, b + 45, 55, 40) * (dry ? 0.75 : 0.7 + 0.3 * hard),
    wet: spell(u, a, b, 18, 22) * hard,
    bolts: loud ? spell(u, a + 15, b - 12, 8, 8) : 0,
    snow: spell(v, p, S, 14, 14) * (dice(j, 7) < 0.28 ? 1 : 0.4 + 0.35 * dice(j, 8)),
  };
}
const FORCED: Record<Exclude<Forced, ''>, typeof FRONT> = {
  clear: {cover: 0, wet: 0, bolts: 0, snow: 0},
  clouds: {cover: 0.75, wet: 0, bolts: 0, snow: 0},
  rain: {cover: 0.9, wet: 0.75, bolts: 0, snow: 0},
  thunder: {cover: 1, wet: 1, bolts: 1, snow: 0},
  snow: {cover: 0, wet: 0, bolts: 0, snow: 1},
};
let isl: any = null;
/** every picture and every step. The title screen, Boot camp and the winner's scene have a sky of their own */
export function cycleTick(dt: number) {
  const own = DAY.held || CAMP.on || !state.ISL,
    want = set.weather === false || own ? FORCED.clear : WXD.force ? FORCED[WXD.force] : frontAt(state.clock),
    // a new island, or one of those scenes: at once. Otherwise softly, also when the clock of a lobby is set right
    k = isl !== state.ISL || own ? 1 : 1 - Math.exp(-dt / 1.2);
  isl = state.ISL;
  for (const n in FRONT) FRONT[n as keyof typeof FRONT] += (want[n as keyof typeof FRONT] - FRONT[n as keyof typeof FRONT]) * k;
}
const none: Air = {cover: 0, rain: 0, dust: 0, snow: 0, bolts: 0};
/** the weather at a spot. On the border of two lands half of each */
export function airAt(x: number, y: number): Air {
  const F = FRONT;
  if (!state.ISL || (F.cover < 0.004 && F.snow < 0.004)) return none;
  const w = state.ISL.weights(x, y),
    green = w.plains + w.jungle + w.beach;
  return {
    cover: Math.min(1, F.cover * (green + w.desert * 0.75 + w.tundra * 0.7) + Math.min(1, F.snow * 1.25) * w.tundra),
    rain: F.wet * green,
    dust: F.wet * w.desert,
    snow: F.snow * w.tundra,
    bolts: F.bolts * green,
  };
}
/** how much less far everybody sees through what falls there: players through the haze, bots by this */
export const murk = (a: Air) => 0.3 * Math.max(a.rain, a.snow, a.dust * 0.9);
