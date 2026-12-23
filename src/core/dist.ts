// How far things are, in the words of a player. A tank is 48 units long, which is about five metres: ten units are one metre. (Until
// v0.86 a thousand units were called a kilometre, so a base "6 km" away was half a minute's drive.)
export const metres = (d: number) => d / 10;
export const howFar = (d: number): string => {
  const m = metres(d);
  return m < 95 ? Math.max(5, Math.round(m / 5) * 5) + ' m' : m < 995 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1) + ' km';
};
