// The dev tools open with a password. The account remembers it, so it is asked once per account; signed in, that goes along to every computer.
// Only a salted, slow hash of the password is in here. All of this runs in the player's browser: it keeps the tools out of everybody's way, it
// can't stop somebody who takes the page apart.
// A new password: SALT is 16 random bytes, HASH is PBKDF2 with SHA-256, ROUNDS rounds and 32 bytes, both in hex. Every account is asked again.
import {me, storeMe} from '../game/account';
import {syncSoon} from '../net/cloud';

const SALT = '9ef922948ef576b06c02e83c105eb438',
  HASH = 'cfb48ffc7c532350981e1ca6c6424d20f6d4c5fc8849b02c54ea5ed5897ca79a',
  ROUNDS = 600_000,
  KEY = HASH.slice(0, 16);

export const devOpen = () => me.dev?.k === KEY;
const remember = (k: string) => {
  me.dev = {k, at: Math.max(Date.now(), (me.dev?.at ?? 0) + 1)};
  storeMe();
  syncSoon();
};
export const lockDev = () => remember('');
/** 'ok', or what is wrong */
export async function unlockDev(pw: string): Promise<string> {
  if (!pw) return 'Type the password first.';
  try {
    const salt = Uint8Array.from(SALT.match(/../g)!, h => parseInt(h, 16)),
      key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']),
      bits = await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS}, key, 256),
      hex = [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
    if (hex !== HASH) return 'That is not the password.';
  } catch (e) {
    return 'This page can’t check the password. Open the game from its normal link.';
  }
  remember(KEY);
  return 'ok';
}
