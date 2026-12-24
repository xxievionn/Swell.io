import {RO} from '../core/royale';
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
import type {Info, Transport} from './transport';

export const PROTO = 13, // bump when packets change shape: different versions must not play together
  MAX_PLAYERS = 8,
  P_NID = 240, // players are 240..247, bots 0..63 and 192..239, guards 64..191
  G_NID = 64,
  BOTS = 112,
  GUARDS = 128,
  NO_ONE = 255,
  THE_BASE = 254;

/** one colour per seat, the first being the classic green */
export const SEAT = ['#6f8a34', '#3f8fd6', '#e0702f', '#c05ac8', '#2fb09c', '#d9b52f', '#d64a5e', '#8f78e0'];

/** the same colours lifted for names and shells, so they read through the drone filter */
export const BRIGHT = ['#a8d65a', '#6cc0ff', '#ff9a55', '#ee8cf6', '#5fe6cf', '#ffe066', '#ff7d8f', '#bda8ff'];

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
  royale: false, // a battle royale, for everybody or (in team mode) for a squad
  match: 0, // the number of the match, when one follows the other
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
/** 1 to 8: whose outposts and soldiers are whose. Alone you are 1 */
export const seatOf = (t: any): number => (t === state.P ? (net.on ? net.idx : 0) : (t.pl?.idx ?? 0)) + 1;
/** a soldier's side: 0 the army, otherwise the seat of the player he fights for (and that player's team) */
export const ally = (side: number, t: any) =>
  side > 8 ? t?.rv === side : side > 0 && isHuman(t) && ((net.on && net.mode === 'team') || seatOf(t) === side);
/** team mode: players can't hurt each other, except for fun in the waiting area. Nor can you and your own soldiers */
export const friends = (a: any, b: any): boolean => (a?.sol ? ally(a.side, b) : b?.sol ? ally(b.side, a) : mates(a, b));
const mates = (a: any, b: any) => net.on && !RO.warm && net.mode === 'team' && a !== b && isHuman(a) && isHuman(b);
/** a shell or tank that belongs to another player: their machine decides what it does */
export const foreign = (src: any) => net.on && !!src && !!src.rem && isHuman(src);
