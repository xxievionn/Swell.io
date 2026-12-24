// The online account: sign in with Google, and your record, name and garage come along to every computer. The browser keeps its own copy, so
// the game never waits for the server and nothing is lost offline. Google's part is a file of its own (signin.js), fetched only when it is
// needed; the database is spoken to directly. Who may read or write what: firestore.rules.
import {CLOUD} from '../data/cloud';
import {cleanLook, looks, packLook, saveLook} from '../data/cosmetics';
import {$} from '../core/dom';
import {logEv} from '../dev/log';
import {enterAcct, leaveAcct, me, packMe, unpackMe} from '../game/account';
import {hooks} from '../sim/hooks';
import {ONLINE} from './online';

type SignIn = {
  ready(): Promise<string | null>;
  signIn(): Promise<string>;
  signOut(): Promise<void>;
  token(): Promise<string | null>;
  remove(): Promise<void>;
};
export const cloudNow = {
  /** off: there is none here. out, busy, in */
  st: 'off' as 'off' | 'out' | 'busy' | 'in',
  note: '',
  /** when it was last safe online */
  saved: 0,
  /** this browser's own record was set aside for the account */
  aside: false,
  changed: () => {},
};
export interface Top {
  name: string;
  pres: number;
  xp: number;
  mine: boolean;
}
const WAS = 'swell.uid', // somebody is signed in here
  SEEN_AT = 'swell.at'; // the newest online copy this browser has seen
let lib: SignIn | null = null,
  fetching: Promise<SignIn> | null = null,
  uid = '',
  syncing: Promise<void> | null = null,
  lastSent = '';
const keepIt = (k: string, v: string | null) => {
  try {
    v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  } catch (e) {}
};
const readKey = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch (e) {
    return null;
  }
};
function tellSt(st: typeof cloudNow.st, note = '') {
  cloudNow.st = st;
  cloudNow.note = note;
  cloudNow.changed();
}
/** fetches Google's part. Do it before the button is pressed: a browser only opens the sign-in window right after a click */
export function prepare(): Promise<SignIn> {
  return (fetching ??= new Promise<SignIn>((ok, no) => {
    const s = document.createElement('script');
    s.src = 'signin.js';
    s.onload = () => ok((lib = (window as any).SwellSignIn(CLOUD)));
    s.onerror = () => ((fetching = null), s.remove(), no(new Error('signin.js')));
    document.head.append(s);
  }));
}

// ---------- the database ----------
class Refused extends Error {
  constructor(public status: number) {
    super('database ' + status);
  }
}
const dbRoot = () => `projects/${CLOUD!.projectId}/databases/(default)/documents`;
async function dbCall(method: string, path: string, body?: any, open = false): Promise<any> {
  const h: Record<string, string> = {};
  if (body) h['Content-Type'] = 'application/json';
  if (!open) {
    const t = await lib!.token();
    if (!t) throw new Refused(401);
    h.Authorization = 'Bearer ' + t;
  }
  const r = await fetch(`https://firestore.googleapis.com/v1/${dbRoot()}${path}`, {method, headers: h, body: body && JSON.stringify(body)});
  if (r.status === 404 && method === 'GET') return null;
  if (!r.ok) throw new Refused(r.status);
  return r.json();
}
const toDoc = (o: Record<string, string | number>) => ({
  fields: Object.fromEntries(
    Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? {integerValue: String(Math.floor(v))} : {stringValue: v}]),
  ),
});
const strOf = (f: any) => (typeof f?.stringValue === 'string' ? f.stringValue : ''),
  intOf = (f: any) => {
    const n = Number(f?.integerValue ?? 0);
    return isFinite(n) && n > 0 ? Math.floor(n) : 0;
  };
const nameNow = () => ($('name').value.trim() || 'Player').slice(0, 14);
const myGarage = () => JSON.stringify({cur: looks.cur, l: looks.l.map(packLook)});
function takeGarage(s: string) {
  try {
    const o = JSON.parse(s);
    if (!Array.isArray(o.l)) return;
    for (let i = 0; i < 3; i++) looks.l[i] = cleanLook(o.l[i]);
    looks.cur = [0, 1, 2].includes(o.cur) ? o.cur : 0;
    saveLook();
  } catch (e) {}
}
/** nobody is in a tank: name and garage may change */
const atTitle = () => !$('start').hidden || !$('acct').hidden;

async function syncOnce() {
  const doc = await dbCall('GET', '/players/' + uid),
    f = doc?.fields,
    first = me.uid !== uid;
  if (first && enterAcct(uid, f ? unpackMe(strOf(f.me)) : null)) cloudNow.aside = true;
  else if (!first && f) enterAcct(uid, unpackMe(strOf(f.me)));
  // the name and the garage: whoever changed them last, here or elsewhere
  if (f && atTitle() && (first || intOf(f.at) > Number(readKey(SEEN_AT) ?? 0))) {
    takeGarage(strOf(f.look));
    const n = strOf(f.name).slice(0, 14);
    if (n) {
      $('name').value = n === 'Player' ? '' : n; // (never the name of whoever was here before)
      keepIt('swell.name', $('name').value);
    }
  }
  const mine = packMe(),
    name = nameNow(),
    look = myGarage();
  if (!f || strOf(f.me) !== mine || strOf(f.name) !== name || strOf(f.look) !== look) {
    const at = Date.now(),
      only = doc ? 'updateTime=' + encodeURIComponent(doc.updateTime) : 'exists=false'; // nobody else wrote in between
    await dbCall('PATCH', `/players/${uid}?currentDocument.${only}`, toDoc({name, me: mine, look, at}));
    await dbCall('PATCH', '/board/' + uid, toDoc({name, pres: me.pres, xp: me.xp, kills: me.kills, best: me.best, at}));
    keepIt(SEEN_AT, String(at));
    topAt = 0; // (the list of top players has changed)
  } else keepIt(SEEN_AT, String(intOf(f.at)));
  lastSent = mine + name + look;
}
/** brings this browser and the online copy together: the higher of each number counts */
export function sync(): Promise<void> {
  if (!uid || !lib) return Promise.resolve();
  return (syncing ??= (async () => {
    try {
      try {
        await syncOnce();
      } catch (e: any) {
        // somebody else, or another tab, was quicker: once more with what is there now
        if (![400, 409, 412].includes(e?.status)) throw e;
        await syncOnce();
      }
      cloudNow.saved = Date.now();
      tellSt('in');
    } catch (e: any) {
      logEv('cloud', String(e?.message ?? e).slice(0, 80));
      if (uid)
        tellSt(
          'in',
          e?.status === 403
            ? 'The database said no. Its rules may not be published yet. Your record is safe in this browser.'
            : e?.status === 404
              ? 'There is no database yet. Your record is safe in this browser.'
              : 'No connection to your online account right now. Your record is safe in this browser and goes online later.',
        );
    } finally {
      syncing = null;
    }
  })());
}
let soonT = 0;
/** something worth keeping has happened */
export function syncSoon(ms = 4000) {
  if (!uid) return;
  clearTimeout(soonT);
  soonT = window.setTimeout(() => void sync(), ms);
}
const WHY: Record<string, string> = {
  'auth/popup-closed-by-user': '',
  'auth/cancelled-popup-request': '',
  'auth/user-cancelled': '',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this page and try again.',
  'auth/unauthorized-domain': `Firebase doesn’t allow this address yet: add ${location.hostname} under Authentication, Settings, Authorized domains.`,
  'auth/operation-not-allowed': 'Google sign-in isn’t switched on in Firebase yet.',
  'auth/configuration-not-found': 'Google sign-in isn’t switched on in Firebase yet.',
  'auth/network-request-failed': 'No connection. Try again in a moment.',
};
export async function signIn() {
  if (cloudNow.st !== 'out') return;
  tellSt('busy');
  try {
    const l = lib ?? (await prepare());
    uid = await l.signIn();
    keepIt(WAS, uid);
    keepIt(SEEN_AT, null);
    cloudNow.aside = false;
    topAt = 0;
    await sync();
    logEv('cloudIn', me.pres);
  } catch (e: any) {
    uid = '';
    tellSt('out', WHY[e?.code] ?? 'Signing in didn’t work. Try again in a moment.' + (e?.code ? ` (${e.code})` : ''));
  }
}
/** back to what this browser had before. The account stays online */
export async function signOut() {
  if (cloudNow.st !== 'in') return;
  tellSt('busy');
  await sync();
  const safe = !cloudNow.note;
  uid = '';
  keepIt(WAS, null);
  keepIt(SEEN_AT, null);
  leaveAcct();
  topAt = 0;
  cloudNow.aside = false;
  try {
    await lib?.signOut();
  } catch (e) {}
  tellSt('out', safe ? 'Signed out. Your account is safe online.' : 'Signed out. What wasn’t online yet waits here for your next sign-in.');
}
/** takes the online account away for good; the record stays in this browser */
export async function removeCloud() {
  if (cloudNow.st !== 'in' || !uid) return;
  tellSt('busy');
  try {
    await dbCall('DELETE', '/board/' + uid);
    await dbCall('DELETE', '/players/' + uid);
    const id = uid;
    uid = '';
    keepIt(WAS, null);
    keepIt(SEEN_AT, null);
    keepIt('swell.me.' + id, null);
    delete me.uid;
    keepIt('swell.me', JSON.stringify(me));
    try {
      await lib!.remove();
    } catch (e) {
      await lib!.signOut(); // Google wants a fresh sign-in for that; there is nothing left in it anyway
    }
    tellSt('out', 'Your online account is deleted. Your record is still in this browser.');
  } catch (e) {
    tellSt('in', 'That didn’t work. Try again in a moment.');
  }
}
let topL: Top[] | null = null,
  topAt = 0;
/** the players with the most prestiges, for everybody to see */
export async function topPlayers(): Promise<Top[]> {
  if (topL && Date.now() - topAt < 60_000) return topL;
  const r = await dbCall(
    'POST',
    ':runQuery',
    {structuredQuery: {from: [{collectionId: 'board'}], orderBy: [{field: {fieldPath: 'pres'}, direction: 'DESCENDING'}], limit: 25}},
    true,
  );
  topAt = Date.now();
  return (topL = (Array.isArray(r) ? r : [])
    .filter((q: any) => q.document?.fields)
    .map((q: any) => ({
      name: strOf(q.document.fields.name).slice(0, 14) || 'Player',
      pres: intOf(q.document.fields.pres),
      xp: intOf(q.document.fields.xp),
      mine: !!uid && q.document.name.endsWith('/' + uid),
    }))
    .sort((a: Top, b: Top) => b.pres - a.pres || b.xp - a.xp)
    .slice(0, 10));
}
export const cloudOn = () => !!CLOUD && ONLINE;
export function initCloud() {
  if (!cloudOn()) return;
  cloudNow.st = 'out';
  if (readKey(WAS)) {
    cloudNow.st = 'busy';
    // after the title screen has settled
    setTimeout(async () => {
      try {
        const id = await (await prepare()).ready();
        if (!id) return (keepIt(WAS, null), tellSt('out'));
        uid = id;
        await sync();
      } catch (e) {
        tellSt('out', 'No connection to your online account right now. Your record is safe in this browser.');
      }
    }, 1200);
  }
  const tell = hooks.tell;
  hooks.tell = () => (tell(), syncSoon());
  setInterval(() => {
    if (uid && !document.hidden && Date.now() - cloudNow.saved > 170_000 && packMe() + nameNow() + myGarage() !== lastSent) void sync();
  }, 30_000);
  document.addEventListener('visibilitychange', () => document.hidden && uid && void sync());
}
