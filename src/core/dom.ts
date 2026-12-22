export const $ = (i: string): any => document.getElementById(i);
export const gl = $('gl'),
  ui = $('ui'),
  uctx = ui.getContext('2d'),
  mm = $('mm'),
  mctx = mm.getContext('2d');
