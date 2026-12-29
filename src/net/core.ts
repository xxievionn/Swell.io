import {RO} from '../core/royale';
import {OWN, TEAMS, WAR, teamOwn, type Teams} from '../core/war';
import type {Look} from '../data/cosmetics';
// Shared network state and the rules for who decides what.
//
//  * Every player's own machine runs their tank and their shells. A hit on your screen is a hit.
//  * The host's machine also runs the world: bots, base guards, crates and the time of day.
//  * Whoever runs a thing keeps its health. Hits on something run elsewhere are sent there as damage.
//  * Shells fired elsewhere are drawn here too, but only bots' shells can hurt things, and only things this machine runs.
//
// Anything run by another machine carries `rem: true`.
import {state} from '../core/state';
import {CL} from '../data/guns';
import type {Info, Transport} from './transport';

export const PROTO = 22, // bump when packets change shape: different versions must not play together
  MAX_PLAYERS = 16,
  PARTIES = 4,
  PARTY_MAX = 4, // players in one party
  P_NID = 232, // players are 232..247, bots 0..63 and 192..231, guards 64..191
  G_NID = 64,
  BOTS = 104,
  GUARDS = 128,
  NO_ONE = 255,
  THE_BASE = 254;

/** one colour per seat, the first being the classic green */
export const SEAT = [
  '#6f8a34',
  '#3f8fd6',
  '#e0702f',
  '#c05ac8',
  '#2fb09c',
  '#d9b52f',
  '#d64a5e',
  '#8f78e0',
  '#8fbf2f',
  '#2f5fd0',
  '#a8572a',
  '#e07fb0',
  '#5fa8b8',
  '#f0e2b0',
  '#8c2f3a',
  '#5a5f6e',
];

/** the same colours lifted for names and shells, so they read through the drone filter */
export const BRIGHT = [
  '#a8d65a',
  '#6cc0ff',
  '#ff9a55',
  '#ee8cf6',
  '#5fe6cf',
  '#ffe066',
  '#ff7d8f',
  '#bda8ff',
  '#cdf56a',
  '#8fa8ff',
  '#d99a6c',
  '#ffb8dc',
  '#a5e0ee',
  '#fff3cf',
  '#e08a92',
  '#b9c0d4',
];

export type Mode = 'ffa' | 'team';
/** bot number i on the wire, and back: the guards sit in between */
export const botNid = (i: number) => (i < G_NID ? i : i + GUARDS),
  botNo = (nid: number) => (nid < G_NID ? nid : nid - GUARDS);

export interface Player {
  peer: string;
  idx: number;
  name: string;
  info: Info;
  look: Look; // from their garage, already checked
  tank: any | null; // their tank on this machine
  life: number;
  kills: number;
  deaths: number;
  xp: number;
  lvl: number;
  cls: string;
  dead: boolean;
  /** battle royales they have won, and when (in seconds of the match) they were given their seat */
  wins?: number;
  sat?: number;
  /** how often they have gone back to level 20 */
  pres?: number; // prestiges in this lobby
  rank?: number; // and those of the account, to show
  career?: number; // the career rank, 1 to 100
  /** where they put their marker */
  mark?: {x: number; y: number} | null;
  /** clock and connection */
  seen: number;
  off: number | null;
  jit: number;
  delay: number;
  /** next event number expected from them; what they expect from us */
  want: number | null;
  acked: number | null;
  shot: number | null;
}

export interface NetEvent {
  seq: number;
  t: number;
  bytes: Uint8Array;
}
export interface Shot {
  seq: number;
  t: number;
  nid: number;
  gun: number;
  ang: number;
  vz: number;
  seed: number;
}

export const net = {
  on: false, // in a running lobby game
  host: true, // this machine runs the world (always true when playing alone)
  mode: 'ffa' as Mode,
  royale: 0 as 0 | 1 | 2, // a battle royale, for everybody or (in team mode) for a squad. 2: Blitz Royale
  /** the party of every seat, 1 to 4. 0: on their own. The host decides */
  party: Array(MAX_PLAYERS).fill(0) as number[],
  /** teams fight for the bases: how many, 2 for Red vs Blue, 4 for Four-Way War, 5 for the four of Capture the Flag. 0: another mode */
  war: 0 as 0 | Teams,
  /** and which of them every seat is in (core/war.ts), 0: not decided. The host says so */
  side: Array(MAX_PLAYERS).fill(0) as number[],
  match: 0, // the number of the match, when one follows the other
  began: 0, // when it was started (Date.now), whichever mode it is. Guests hear it from the host
  code: '',
  seed: 0,
  map: 0, // fingerprint of the host's map
  spot: null as [number, number] | null, // where the host's tank started, so a team begins together
  idx: 0,
  gen: 0, // goes up each time someone takes over as host
  t: null as Transport | null,
  players: new Map<string, Player>(), // everyone else
  hostPeer: '',
  kills: 0,
  deaths: 0,
  life: 0,
  applying: false, // carrying out something another machine decided
  allow: false, // let another player's damage through (it was decided on their machine)
  evs: [] as NetEvent[],
  evSeq: 0,
  shots: [] as Shot[],
  shotSeq: 0,
  hurt: new Map<any, {amt: number; slow: number; burn: number; kx: number; ky: number}>(), // damage waiting to be sent
  gone: new Map<number, number>(), // crates already popped here while the host's word is on its way
  later: [] as {at: number; p: Player; s: Shot}[], // shells to draw when their moment comes
  // for the connection readout
  up: 0,
  down: 0,
};

export const others = () => [...net.players.values()].filter(p => p.idx >= 0);
export const isHuman = (o: any) => !!o && o.cls != null && !o.bot;
/** every living player's tank, yours included */
export const humans = (): any[] => state.tanks.filter((t: any) => !t.bot && !t.dead);
/** 1 to 16: whose outposts and soldiers are whose. Alone you are 1 */
export const seatOf = (t: any): number => (t === state.P ? (net.on ? net.idx : 0) : (t.pl?.idx ?? 0)) + 1;
/** the number of a player's seat, not of a commander (data/rivals.ts) or nobody */
export const isSeat = (own: number) => own > 0 && own <= MAX_PLAYERS;
/** two seats that fight on the same side: everybody in team mode, otherwise a party */
export const allied = (a: number, b: number): boolean => {
  if (WAR.on) return a > 0 && b > 0 && teamSeat(a) === teamSeat(b);
  return (
    isSeat(a) &&
    isSeat(b) &&
    (a === b || (net.on && (net.mode === 'team' || (net.party[a - 1] > 0 && net.party[a - 1] === net.party[b - 1]))))
  );
};
/** red against blue: which team an owner is, or whoever sits in this seat */
const teamSeat = (own: number) => teamOwn(own) || (net.on ? net.side[own - 1] : WAR.mine);
/** the team you are in, 0 when there are none */
export const myTeam = (): number => (!WAR.on ? 0 : state.P?.team || (net.on ? net.side[net.idx] : WAR.mine) || 1);
/** the colour of a tank's name and shells where it isn't an ordinary bot's: its player's, or its team's */
export const tint = (t: any): string | undefined => (WAR.on ? TEAMS[t?.team]?.txt : t?.pl ? BRIGHT[t.pl.idx] : undefined);
/** a shell: your own gold (white where a team is yellow), a player's in theirs, a bot's red; with teams, the colour of the team */
export const shotTint = (o: any): string =>
  o === state.P ? (WAR.on && WAR.teams.length > 2 ? '#fff6e0' : '#ffcf4a') : (tint(o) ?? (o.bot ? '#ff6a4a' : '#ffcf4a'));
/** and its dot on the maps */
export const dotOf = (t: any): string => (WAR.on ? TEAMS[t?.team]?.col : t?.pl ? SEAT[t.pl.idx] : undefined) ?? '#ff5a3c';
/** does this player fight with you? */
export const pal = (p: Player) => allied(p.idx + 1, net.idx + 1);
/** are there others who could be on your side? In a team always, otherwise if you are in a party */
export const grouped = () => net.on && (WAR.on || net.mode === 'team' || net.party[net.idx] > 0);
/** your side without you, those still alive */
export const mates = (): any[] => (grouped() ? humans().filter(t => t !== state.P && allied(seatOf(t), net.idx + 1)) : []);
/** a soldier's side: 0 the army, otherwise the seat of the player he fights for (and that player's team) */
export const ally = (side: number, t: any): boolean =>
  side > OWN
    ? t?.team > 0 && t.team === side - OWN
    : side > MAX_PLAYERS
      ? t?.rv === side
      : side > 0 && isHuman(t) && allied(side, seatOf(t));
/** a party can't hurt each other, anywhere. Nor can a team, except for fun in the waiting area. Nor can you and your own soldiers */
export const friends = (a: any, b: any): boolean => (a?.sol ? ally(a.side, b) : b?.sol ? ally(b.side, a) : sameSide(a, b));
const sameSide = (a: any, b: any) => {
  if (WAR.on) return a !== b && a?.team > 0 && a.team === b?.team;
  if (!net.on || a === b || !isHuman(a) || !isHuman(b)) return false;
  if (net.mode === 'team' && !RO.warm) return true;
  const p = net.party[seatOf(a) - 1];
  return p > 0 && p === net.party[seatOf(b) - 1];
};
/** may you read whose tank this is? Your own side, and what is no player: the army, a commander, the Warlord */
export const named = (t: any): boolean => t === state.P || !(t.pl || t.sk) || (!!t.pl && pal(t.pl)) || friends(t, state.P);
/** what a tank is called on your screen. The names of the others stay hidden (Spencer, 2026-12-28): only what they drive, "Sniper" */
export const called = (t: any): string => (named(t) ? t.name || 'Tank' : (CL[t.cls]?.n ?? 'Enemy'));
/** a shell or tank that belongs to another player: their machine decides what it does */
export const foreign = (src: any) => net.on && !!src && !!src.rem && isHuman(src);
