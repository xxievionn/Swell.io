// Four commanders who are after the same bases as you are, and for the same reason: the XP.
export interface Rival {
  /** their number among the owners of bases. Players are 1 to 16 (MAX_PLAYERS in net/core.ts) */
  own: number;
  name: string;
  col: string;
  /** the same, light enough to read as text on dark */
  txt: string;
}
const FIRST = 17;
export const RIVALS: Rival[] = [
  {own: FIRST, name: 'Col. Drake', col: '#c23a26', txt: '#ff7f66'},
  {own: FIRST + 1, name: 'Maj. Stone', col: '#ddd3b8', txt: '#efe6cc'},
  {own: FIRST + 2, name: 'Capt. Vega', col: '#3558c4', txt: '#8aa6ff'},
  {own: FIRST + 3, name: 'Gen. Kruger', col: '#c2408c', txt: '#f58ac9'},
];
const BY_NAME = new Map(RIVALS.map(r => [r.name, r.own]));
/** which of them a tank belongs to, by its name (that is all another machine hears of it). 0: none */
export const rivalSeat = (name: string): number => BY_NAME.get(name) ?? 0;
export const rivalOf = (own: number): Rival | undefined => RIVALS[own - FIRST];
export const isRival = (own: number) => own >= FIRST && own < FIRST + 4;
