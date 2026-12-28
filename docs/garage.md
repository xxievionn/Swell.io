# The garage

Everything here is looks only: no item makes a tank faster, stronger or harder to hit.

## What there is

| tab                | how many        | list (names)                  | how it looks                                                        |
| ------------------ | --------------- | ----------------------------- | ------------------------------------------------------------------- |
| body               | 11              | `BODIES` in data/cosmetics.ts | `mkBody` in render/skins.ts, 7 to 10 in render/skins2.ts            |
| barrel             | 12              | `BARRELS`                     | `mkGun` in render/skins.ts, 8 to 11 in render/skins2.ts             |
| pattern            | 33              | `PATTERNS`                    | one shader, render/patterns.ts                                      |
| hat                | 78              | `HATS`                        | `DEFS` in render/skins.ts, then render/extras.ts, render/extras2.ts |
| back, antenna      | 16, 13          | `CARGO`, `AERIALS`            | render/extras.ts, render/extras2.ts                                 |
| trail, kill effect | 16, 13          | `TRAILS`, `BURSTS`            | sprites, render/party.ts                                            |
| flag               | 128             | data/flags.ts                 | drawn there                                                         |
| color              | 32 and your own | `PAINTS`                      |                                                                     |

A second big batch, about half as much again of every type, came after v0.123 (Spencer: "work them in to the current upgrade paths ... dont just throw them on the end mix them in ... as silly as youd like").

## What brings what

- One line per item in data/unlocks.ts: a silly stat and which of its ten medals. The medals are about as many hours of play apart as `HOURS` in data/deeds.ts says (6 minutes, 18 minutes, 48 minutes, 2, 5, 12, 28, 60 hours ...).
- Tank bodies count prestiges and nothing else: bathtub 4, scout 7, dumpster 11, bulldog 16, rover 25, dome 40, shark 50, landship 65, pirate ship 80, stealth 100.
- Some hats and flags come from ranks (`HAT_RANK`, `FLAG_RANK`), a few hats from prestiges (`HAT_NEED`).
- Free: all colors, country flags, the star flag, the traffic cone, the yarmulke.
- Rules it was put together by: every stat brings something; no two items share a medal; the item fits its stat (the outhouse comes from hiding in the menu); quick ones in the first minutes of every tab, and one long haul at the end of each.
- Every tab shows its items from easy to hard (`hoursOf`), equally hard ones by name, so a new batch mixes in by itself.
- An unlock that gets harder must not take anything away: put the old rule into `WAS` in data/unlocks.ts, and count up `gf` in game/account.ts and game/deeds.ts.

## Adding something

1. Add the name at the END of its list. Looks are saved and sent by number, so nothing may move.
2. Add the model at the same place in its list, and a line in data/unlocks.ts.
3. Keep to the house rules at the top of render/skins.ts: bodies inside the classic footprint with the turret at the same height, barrels exactly as long as the classic one.
4. Looks travel as JSON: no change to the packets. A friend with an older version sees the plain item.

## Barrels that run into each other

Guns that overlap lay at exactly the same height, and the graphics card could not decide which one is in front: they flickered (Killer Bees most of all). Now `liftOf` in render/skins.ts gives every barrel that touches a longer one a step up or down of 0.034, a few centimeters. Only the drawing moves; where shells start and fly comes from data/guns.ts and is the same as before.
