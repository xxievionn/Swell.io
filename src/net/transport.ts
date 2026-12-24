// What the game needs from a connection. Two kinds exist: Claude's page rooms and direct browser-to-browser links.
// `info` is small, slow-changing JSON (name, who hosts, lobby settings); `data` is the packed game state, sent about 20 times a second.
// Data may arrive late, twice or never: the protocol on top is built for that.
export type Info = Record<string, any>;

export interface Handlers {
  info(peer: string, info: Info): void;
  data(peer: string, bytes: Uint8Array): void;
  leave(peer: string): void;
  /** the connection itself is gone (not just one player) */
  lost(why: string): void;
}

export interface Transport {
  readonly kind: 'room' | 'direct';
  readonly me: string;
  setInfo(info: Info): void;
  send(bytes: Uint8Array): void;
  /** most bytes one send can carry right now */
  room(): number;
  /** called every network tick; lets a transport that must be polled deliver what has arrived */
  poll(): void;
  /** false while this machine itself is cut off (as opposed to someone else having left) */
  linked(): boolean;
  /** bytes this machine has sent in all, what it passes on for others included (for the connection readout) */
  sent?: number;
  /** set by the game: may this packet from one player to another be left out? Only the host of direct links passes packets on, and pays for each */
  spare?: ((from: string, to: string) => boolean) | null;
  /** we gave up on this player; if they are heard from again, introduce them again first */
  forget(peer: string): void;
  close(): void;
}

export class LobbyError extends Error {}
