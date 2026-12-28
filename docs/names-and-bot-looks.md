# Who is who: hidden names, and bots that dress up

Spencer, 2026-12-28: "have bots have randomized customization and dont allow players to see names of other players".

## Names

- `named(t)` in net/core.ts says whether you may read whose tank it is: your own side (party, team), and what is no player: the army, the commanders, the Warlord.
- `called(t)` is what a tank is called on your screen: its name, or for everybody else what they drive ("Sniper"). Use it wherever a tank is mentioned. Never `t.name` directly.
- Over an enemy tank only its level stands ("Lv 23"): how strong, not who. Without the stars of a player's rank and without their seat's color, which would tell people from bots.
- So: name tags, kill feed, leaderboard, death screen, spectating, the winner of a battle royale, bounties, the maps, the parachutes, base alarms, and the list of players during a match.
- Names are still there where a lobby comes together: the list of lobbies, the lobby page, the waiting area's list, and "... JOINED" and "... LEFT".
- The names still travel in the packets. Only the display hides them.

## Looks of bots

- `mkBot` in sim/tanks.ts makes a bot that stands for a player: a name, and a number `sk` that its whole look follows from (`botLook` in data/cosmetics.ts). In a lobby only that number is sent (PROTO 21), so everybody sees the same.
- The army, commanders and bosses are made with `mkTank` and have no `sk`: they look as they always did.
- What takes long to earn in the garage is rare on bots too (weight 1 / (1 + hours / 8)): two in three drive the classic body, about one in a hundred the stealth body.
- In the team modes they wear the color of their team and keep hats, barrels and the rest, like people do. The switch for looks in Settings undresses them.

## What it costs

- Tanks used to share a few hundred models. Now nearly every one is its own, so: no model for a bot too far away to be seen, one new model per picture at most, and models nobody wears are let go (`KEEP` in render/tanks.ts).
- The bodies with a pattern and the classic body in every color are made ahead of time (render/prep.ts).
