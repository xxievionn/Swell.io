export {rnd} from '../core/math';
/** an angle difference brought into -pi..pi */
export const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
