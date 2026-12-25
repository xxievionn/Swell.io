// The message wheel (ui/comms.ts): a short burst of radio, then a few tones that say what sort of message it is before you have read it.
// Orders go up, warnings are two sharp notes, friendly ones are soft, "fall back" goes down. They belong to the slider "Signals".
import {SFX, nz, sfxOK, sfxOut, throttle, tone} from './sfx';

export type Radio = 'up' | 'alarm' | 'kind' | 'down';
const NOTES: Record<Radio, [number, number][]> = {
  // [when, pitch]
  up: [
    [0.05, 440],
    [0.13, 587],
  ],
  alarm: [
    [0.05, 784],
    [0.14, 784],
    [0.23, 988],
  ],
  kind: [
    [0.05, 523],
    [0.12, 659],
    [0.19, 784],
  ],
  down: [
    [0.05, 587],
    [0.14, 440],
    [0.23, 330],
  ],
};
export function radio(k: Radio, vol: number, pan: number) {
  if (!sfxOK() || throttle('radio', 60)) return;
  const t = SFX.ac.currentTime,
    hard = k === 'alarm',
    out = sfxOut('volCall', (hard ? 0.68 : 0.56) * vol, pan),
    q = 0.985 + Math.random() * 0.03;
  nz(out, t, 0.05, 'bandpass', 2400, 1700, 1.6, 0.42);
  for (const [d, f] of NOTES[k]) {
    tone(out, t + d, hard ? 0.075 : 0.11, 'triangle', f * q, f * q, 0.5, 0.004);
    tone(out, t + d, 0.06, hard ? 'square' : 'sine', f * 2 * q, f * 2 * q, hard ? 0.07 : 0.14, 0.004);
  }
  // the key of the radio goes back up
  nz(out, t + 0.33, 0.035, 'bandpass', 1900, 2600, 1.6, 0.26);
}
