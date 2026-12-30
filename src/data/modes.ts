// The game modes: what the menu, the list of lobbies and the lobby page know about each of them. To add one, add a line here, and say in
// net/lobby.ts (`setMode`, `wayOf`) what it means for the match.
import blitz from '../assets/modes/blitz.webp';
import br from '../assets/modes/br.webp';
import ctf from '../assets/modes/ctf.webp';
import four from '../assets/modes/four.webp';
import ffa from '../assets/modes/ffa.webp';
import rvb from '../assets/modes/rvb.webp';
import squad from '../assets/modes/squad.webp';
import team from '../assets/modes/team.webp';

/** the ways to play, as one word each. The words travel between computers: don't change them */
export type Way = 'br' | 'blitz' | 'rvb' | 'four' | 'ctf' | 'squad' | 'ffa' | 'team';
export interface GameMode {
  id: Way;
  name: string;
  /** one line about it */
  line: string;
  /** two or three short facts */
  facts: string[];
  pic: string;
  /** can it be played without a lobby? What starts it is in ui/modes.ts (`ALONE`) */
  alone: boolean;
  /** not ready yet: it is in the list, but can't be chosen */
  soon?: boolean;
}
/** in the order of the menu */
export const MODES: GameMode[] = [
  {
    id: 'br',
    name: 'Battle royale',
    line: 'Drop in, level up, and be the last tank or party in the storm.',
    facts: ['50 tanks', 'One life', 'Parties of up to 4'],
    pic: br,
    alone: true,
  },
  {
    id: 'blitz',
    name: 'Blitz Royale',
    line: 'Battle royale in a third of the time. The storm is already on the island when you drop.',
    facts: ['50 tanks from level 15', 'About 5 minutes', 'Parties of up to 4'],
    pic: blitz,
    alone: true,
  },
  {
    id: 'rvb',
    name: 'Red vs Blue',
    line: 'Two teams of 50 start on opposite coasts and fight for the bases.',
    facts: ['Take their control point to win', 'Back in 10 seconds', 'New sides every match'],
    pic: rvb,
    alone: true,
  },
  {
    id: 'four',
    name: 'Four-Way War',
    line: 'Red, blue, green and yellow. Take over a color and nobody of it comes back. The last color standing wins.',
    facts: ['Four teams of 25', 'Take over all three colors', 'Back in 10 seconds'],
    pic: four,
    alone: true,
  },
  {
    id: 'ctf',
    name: 'Capture the Flag',
    line: 'Four teams, four flags. Take one of theirs and bring it home for a point.',
    facts: ['Four teams of 25', 'First to 3 points', 'Level 1 after every defeat'],
    pic: ctf,
    alone: true,
  },
  {
    id: 'squad',
    name: 'Royale squad',
    line: 'Battle royale with everybody in the lobby on one team, against the bots.',
    facts: ['50 tanks', 'One life', 'All of you together'],
    pic: squad,
    alone: false,
  },
  {
    id: 'ffa',
    name: 'Free Island Mode',
    line: 'Take bases and hold them. No storm and no end, everyone for themselves.',
    facts: ['No time limit', 'Come back as often as you like', 'Parties of up to 4'],
    pic: ffa,
    alone: true,
  },
  {
    id: 'team',
    name: 'Free Island Team-up',
    line: 'The open island with everybody in the lobby on one team, against the bots.',
    facts: ['No time limit', 'Shared bases', 'All of you together'],
    pic: team,
    alone: false,
  },
];
export const modeOf = (id: string): GameMode => MODES.find(m => m.id === id) ?? MODES[0];
/** those that can be played now */
export const ready = () => MODES.filter(m => !m.soon);
