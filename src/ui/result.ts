// The page with your result comes in line by line (styles/pro.css), and every line that says something ticks. The buttons don't wait for it.
import {resultPage} from '../audio/moments';
import {$} from '../core/dom';

/** the same times as in the styles */
const RESULT_LINES = [
  ['overMsg', 0.34],
  ['overScore', 0.5],
  ['oSum', 0.66],
  ['overBest', 0.78],
  ['ovDeeds', 0.9],
] as const;
export function showResult(won = false) {
  $('over').hidden = false;
  resultPage(
    won,
    RESULT_LINES.filter(([id]) => $(id).offsetHeight > 0 && $(id).textContent).map(l => l[1]),
  );
}
