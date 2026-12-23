// Four commanders who are after the same bases as you are, and for the same reason: the XP.
export interface Rival {
  /** their number among the owners of bases. Players are 1 to 8 */
  own: number;
  name: string;
  col: string;
  /** the same, light enough to read as text on dark */
  txt: string;
}
export const RIVALS: Rival[] = [
  {own: 9, name: 'Col. Drake', col: '#c23a26', txt: '#ff7f66'},
  {own: 10, name: 'Maj. Stone', col: '#ddd3b8', txt: '#efe6cc'},
  {own: 11, name: 'Capt. Vega', col: '#3558c4', txt: '#8aa6ff'},
  {own: 12, name: 'Gen. Kruger', col: '#c2408c', txt: '#f58ac9'},
];
const BY_NAME = new Map(RIVALS.map(r => [r.name, r.own]));
/** which of them a tank belongs to, by its name (that is all another machine hears of it). 0: none */
export const rivalSeat = (name: string): number => BY_NAME.get(name) ?? 0;
export const rivalOf = (own: number): Rival | undefined => RIVALS[own - 9];
export const isRival = (own: number) => own > 8 && own < 13;
