# TideWeave

A browser weaving puzzle where a rising tide and shifting currents force you to reroute threads across a grid before the water closes in — with a deterministic daily seed for a fresh puzzle every day.

![TideWeave desktop](docs/screenshots/desktop.png)

![TideWeave mobile](docs/screenshots/mobile.png)

## Why TideWeave

| Alternative | What it offers | What TideWeave adds |
| --- | --- | --- |
| Generic mazes | Static walls, one path | Time pressure: the tide rises and floods cells mid-game |
| BrowserQuest-style multiplayer experiments | Sprawling multiplayer shells | A focused single-player puzzle with deterministic daily seeds |
| OpenFrontIO-style RTS | Broad simulation | A tight, readable puzzle loop with instant replay and shareable seeds |
| sandspiel-style CA toys | Open-ended simulation | Structured goals: weave every thread through unflooded, valid cells |

## Features

- Grid-based weaving board — route threads from a source to a sink
- Rising tide — water climbs over time and floods cells from the bottom up
- Moving currents — animated flow fields that push or block movement each tick
- Daily seed mode — deterministic puzzle generated from the date, shareable via URL
- Free-play mode — custom seeds and easy / normal / hard difficulty
- Score and streak system with local persistence (localStorage)
- Deterministic replay — the same seed reproduces the exact board and tide schedule
- Keyboard and touch input, responsive canvas rendering
- Pure core logic (board, tide, currents, solver) decoupled from the DOM — plugin-ready
- Daily leaderboard-lite — local best times per seed

## Install and run

Requires Node.js 20+ (developed on Node 22).

```bash
npm install
npm run dev      # start the dev server (Vite)
npm run build    # type-check + production build into dist/
npm run preview  # preview the production build
```

## Tests

```bash
npm test         # Vitest unit suite
```

Covers seed stability, board/routing rules, tide schedule, currents, win/loss, share round-trips, streaks, and web helpers.

## How to play

- **Daily mode**: the puzzle is generated deterministically from today's date. Best time is saved locally per day.
- **Free-play mode**: enter a custom seed and pick a difficulty. The same seed always reproduces the same board.
- Threads run from a **source** to a **sink**. Click/tap a thread, then a destination cell (or use the keyboard cursor + Enter) to reroute it.
- The **tide** rises every few ticks, flooding cells from the bottom up. **Currents** push/block movement each tick. Reroute before the water reaches a thread.
- Win by routing every thread through unflooded, valid cells. Lose if the tide floods the board or a thread is fully submerged.

## Project layout

```
src/core/   dependency-free game logic (no DOM imports)
  rng.ts       deterministic RNG (hashString, mulberry32, Rng)
  seed.ts      date/string -> numeric seed
  board.ts     board layout generation
  model.ts     grid model, thread routing rules
  tide.ts      tide schedule and flooding
  currents.ts  moving current fields
  game.ts      game loop + state machine (menu/playing/won/lost)
  share.ts     URL-hash encode/decode for replay/share
src/web/     thin DOM/canvas shell over the core
test/        Vitest unit tests
```

## Using the core as a plugin

The core in `src/core/` has **no DOM imports** and is a plain ES module. It can be embedded in any host (iframe, Tauri app, another web game, Node tooling).

```ts
import { createGame, dateToSeed, customSeedToSeed } from 'tideweave/core';

const seed = dateToSeed(new Date());           // or customSeedToSeed('my-seed')
const game = createGame(seed, { difficulty: 'normal' }); // alias: new Game(seed, config)

game.start();
game.moveThread(0, [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }]); // reroute thread 0
game.tick();                                   // advance one tick (tide + currents)
const s = game.state;                          // { phase, tick, tideLevel, solved, lost, ... }
```

Public API (exported from `src/core/index.ts`):

- `createGame(seed, config?)` — facade returning a `Game` (alias: `new Game(seed, config?)`); `config`: `{ size?, difficulty?, tide?, currents?, currentCount? }`
- `game.start()`, `game.reset()`, `game.tick()` (alias `step()`), `game.moveThread(threadId, path)` (alias `setPath()`), `game.autoSolve(threadId)`, `game.state` (getter)
- `generateBoardLayout(seed, opts?)`, `BoardModel`, `TideTracker`, `CurrentTracker`, `generateCurrents`
- `dateToSeed(date)`, `customSeedToSeed(str)`, `hashString(str)`, `mulberry32(seed)`
- `encodeShare(state)` / `decodeShare(hash)` for replay/share URLs

To wrap as a plugin: build `src/core` as an ES module (e.g. with `tsc` or `vite build` in a small package), expose `src/core/index.ts` as the package entry, and let the host render `game.state`, `game.model`, `game.tide`, `game.currents` however it likes. The web app in `src/web/` is one such host.

## License

MIT — see [LICENSE](LICENSE).
