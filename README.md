# best-turn-based-tactics-game-20261213-1600

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zenryumaken/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zenryumaken/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

ASHWATCH — turn-based tactics where the enemy is a wildfire with a mind. Command a 4-person fire crew against the Ember Wraiths across 5 maps of the Ashen Vale, and call the RAIN BREAK before the town hall burns.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network, plain static files under `game/`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=eeggzeyh&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>

---

# ASHWATCH — Hold the Firebreak

An original turn-based tactics game built for the [Make.fun best turn-based tactics game bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600) — $100 shared by the 50 best entries.

## The game

The Ember Wraiths are torching the Ashen Vale, one town at a time. You are the Ashwatch: Mara the Captain, Jun the Hose, Petra the Sawyer and Ilya the Scout.

- **The fire is a third army.** Wraiths ignite the pines; at round end the wildfire spreads downwind (the wind is telegraphed, the tiles about to burn glow red). Forest gives cover but burns; rock and water block; Petra can cut a firebreak the flames cannot cross.
- **Real tactics, readable at a glance.** Individual initiative with a turn-order ribbon, blue move ranges, red in-range outlines, a combat forecast (hit %, damage, lethal, counter), and every wraith wearing its intent — who it will hunt, and for how much.
- **The RAIN BREAK.** Dousing fire and dropping wraiths charges the storm meter. At 100%, call the rain: every fire drowned, the crew healed, the wraiths scalded. Timing it is the whole game.
- **A campaign that ends.** Five maps — Pine Hollow, Miller's Ford, Cinder Ridge, Saltmarsh Town, and Crownfire Peak, where the Crown Wraith sets the ground ablaze around itself. Between maps: pick 1 of 3 upgrades; crew level up; the fallen are carried home injured, never forgotten.
- **Win or lose for real.** Defeat every wraith and save the hall, or watch the Vale burn. Deterministic seeded battles: same seed, same fight.

## Play

Mouse or keyboard: click a blue tile to move, click a wraith to attack, **Q** ability, **Space** wait, **R** rain break, **WASD** cursor + **Enter** to confirm.

## Files

- `game/src/config.js` — the crew, the wraiths, the five maps, the upgrades
- `game/src/battle.js` — initiative, movement, fire spread, storm, AI intents (pure rules)
- `game/src/render.js` — board, tokens, ranges, ribbon, panels (canvas)
- `game/src/main.js` — campaign, screens, input, enemy sequencing
- `game/src/shots.js` — screenshot staging + full-campaign autotest, played by the real rules
- `game/src/random.js`, `game/src/audio.js` — seeded RNG, Web Audio bleeps
