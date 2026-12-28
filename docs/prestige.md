# Prestige and accounts

From level 80, in Red vs Blue from level 40 (Spencer, 2026-12-25: "allow prestiging in red vs blue"), you can start over at level 20 (hold G). `from()` in sim/prestige.ts.

## Prestige points (after v0.117)
Asked for by Spencer: "instead of the current boosts you get the option of adding +1 max to any of your stats from the tab button screen ... this still resets after match". Each prestige is one point. You give it out on the upgrade wheel (Tab; on a phone in the list), into any of the nine upgrades. That upgrade is then a level higher from the start, on every tank of yours, and goes one level further than ten. Two points in Shot Damage: you start with 2 and can reach 12. The levels from prestiges are the first ones on the branch and have a bold outline.

- It replaces everything in the table below: no extra XP, no double XP on the way back, no 2% damage and health, no 5 points. At level 20 you have the 18 points of that level.
- `pres.at` (sim/prestige.ts) says where the points of this game went, `t.pr` which of the levels in `t.st` come from them, `capOf(t, i)` (data/stats.ts) how far an upgrade goes. `t.st` always counts both, so nothing that uses an upgrade has to know.
- They last as long as `pres.n`: until you leave the lobby, until the next match, or as long as you continue that island (kept as `pa` in the saved run). The account keeps the count, for rank and headgear.
- No limit on how many go into one upgrade. The number keys outside the wheel never spend one.
- Rival commanders you meet have 70% of your prestiges, as points in upgrades drawn at random.
- There is no prestige in a battle royale, so nothing changes there.
- An island kept from before, with prestiges: the points are there to give out, and the tank gets its upgrade points back to spend anew.
- Packets: each upgrade takes a byte now instead of four bits (PROTO 16).
- Switch: `presPoints`. Off brings back what follows.

**Since v0.94:** everybody starts a lobby, or a new island alone, with no prestiges. What you earn there helps you until you leave (alone: as long as you continue that island). The account counts every prestige for good and shows it: rank, stars next to the name, headgear. It brings no strength. Two numbers, `pres.n` (here) and `me.pres` (account). The switch "Everybody starts a lobby or an island without prestiges" (`presLobby`) puts v0.86 to v0.93 back, where the account's prestiges helped everywhere.

## Tank bodies (after v0.122)
Asked for by Spencer: tank bodies are "some of the hardest to get, progressively getting harder", the last one at 100 prestiges. They count the account's prestiges, over all games: bathtub 4, scout 7, dumpster 11, bulldog 16, rover 25, dome 40, shark 50, landship 65, pirate ship 80, stealth 100 (`bodies` in data/unlocks.ts, see garage.md). Somebody who saved a look with such a body before has the classic one until they get there (`myLook` in data/cosmetics.ts); everything else on a saved look stays.

## Before that: what each one brought, until you left
| | each | until |
|---|---|---|
| XP | +10%, added to what your bases give | no limit |
| damage and health | +2% each | 20 prestiges, +40% |
| upgrade points | +5 | 36: a level 60 tank then has every upgrade |
| the way back to 60 | double XP, from the first one on | |
| rank (account) | 15 of them, General of the Army at 50 | the stars go on |
| headgear (account) | helmet at 1, beret at 2, officer's cap at 5, general's cap at 10 | |

## Is it worth it?
(These times are from the old level curve, before v0.108. See levels.md.)

From 60 to 80 it takes 153,000 XP. An automatic player makes about 2,400 a minute there without bases (measured for v0.77). One round from 20 back to 80, worked out from that:

| prestiges | alone | with ten bases |
|---|---|---|
| none (first climb, from level 1) | 75 min | 50 min |
| 1 | 62 min | 43 min |
| 5 | 45 min | 34 min |
| 10 | 34 min | 27 min |

Climbing from 80 to 100 instead costs 251,000 XP and gives ten points that are gone with the tank.

## Against others
Rival commanders you meet have 70% of your prestiges, so they grow with you. In a lobby the host can switch off either part: "Prestiges belong to your account and count in every game" (off: everybody starts at zero, as before v0.86) and "Every prestige adds 2% damage and health".

## The account
src/game/account.ts. Kept in the browser (`swell.me`): prestiges, XP in all, kills, commanders, bases, best level, time. No name, no password, no server. The account code is those numbers and a checksum; using one keeps the higher of each number, so nothing is ever lost. The checksum catches typing mistakes, not cheats. For accounts you log in to from anywhere, `load()` and `storeMe()` are the two places to connect a server.

## Online accounts
Sign in with Google (src/net/cloud.ts, src-signin/signin.ts), kept in the owner's own Firebase project on the free plan. To switch them on, put the project's web config into `src/data/cloud.ts`, publish `firestore.rules` in the Firebase console, enable Google under Authentication and add the game's address to the authorized domains. Two collections: `players/{uid}` (record, name, garage: only its owner can read it) and `board/{uid}` (game name, prestiges, XP: public, for the list of top players). Only on the game's own web page, not in the Claude copy and not in a downloaded file. Numbers come from the players' own browsers, so a determined cheater can invent them; they give no advantage in a game.
