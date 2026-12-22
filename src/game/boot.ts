import * as THREE from 'three';
import {$} from '../core/dom';
import {state} from '../core/state';
import {loop} from './loop';
import {newWorld} from './session';
import {initGL} from '../render/init';
import {hud} from '../ui/hud';

export function start(d) {
  if (d && d.best > state.best) state.best = d.best;
  $('name').value = (d && d.name) || state.lastName;
  if (typeof THREE === 'undefined') {
    $('noGL').hidden = false;
    $('play').disabled = true;
    return;
  }
  initGL();
  newWorld();
  hud();
  requestAnimationFrame(loop);
}

export function initBoot() {
  window.claude?.hot?.snapshot(() => ({best: state.best, name: $('name').value}));
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
