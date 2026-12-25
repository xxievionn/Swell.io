// Recorded loops: getting the file ready, and playing it round and round. Shared by nature (ambient.ts) and the engine (engine.ts).
import {SFX} from './sfx';

/** a quarter of a second of the loop stands in front of it once more, whatever an mp3 decoder puts there (tools/ambient.py, tools/engine.py) */
export const WRAP = 0.25;
/** url: the file as text, part of the page */
export function decode(url: string): Promise<AudioBuffer> {
  const s = atob(url.slice(url.indexOf(',') + 1)),
    b = new Uint8Array(s.length);
  for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i);
  let ac: BaseAudioContext = SFX.ac;
  try {
    // there is nothing above 16 kHz in them: this takes a third less memory
    ac = new OfflineAudioContext(1, 1, 32000);
  } catch (e) {
    // (an older browser: at full rate)
  }
  return ac.decodeAudioData(b.buffer);
}
/** starts it `at` seconds into the loop */
export function loopOf(buf: AudioBuffer, len: number, at: number): AudioBufferSourceNode {
  const s: AudioBufferSourceNode = SFX.ac.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.loopStart = WRAP;
  s.loopEnd = WRAP + len;
  s.start(0, WRAP + (at % len));
  return s;
}
