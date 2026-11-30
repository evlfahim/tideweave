# TideWeave

> A browser weaving puzzle where a rising tide and shifting currents force you to reroute threads across a grid before the water closes in, with a daily seed for a fresh puzzle each day.

Task: TideWeave: browser weaving puzzle where rising tide and moving currents force rerouting threads; better than generic mazes by adding pressure and daily seeds #game #web _(idea from Jarvis)_

## Why it is better than what exists
- Generic mazes: TideWeave adds time pressure (rising tide) and moving currents that change the board mid-game, not just static walls
- BrowserQuest-style multiplayer experiments: TideWeave is a focused single-player puzzle with deterministic daily seeds instead of a sprawling multiplayer shell
- OpenFrontIO-style RTS: TideWeave trades broad simulation for a tight, readable puzzle loop with instant replay and shareable seeds
- sandspiel-style CA toys: TideWeave gives structured goals (weave a path, survive the tide) rather than open-ended simulation

## Features
- Grid-based weaving board with threads that must route from source to sink
- Rising tide mechanic: water level climbs over time, flooding cells and forcing reroutes
- Moving currents: animated flow fields that push or block threads each tick
- Daily seed mode: deterministic puzzle generated from the date, shareable via URL
- Free-play mode with custom seeds and difficulty settings
- Score and streak system with local persistence (localStorage)
- Deterministic replay: same seed reproduces the exact board and tide schedule
- Keyboard and touch input, responsive canvas rendering
- Pure core logic (board, tide, currents, solver) decoupled from DOM for plugin wrapping
- Daily leaderboard-lite: local best times per seed

## Stack
TypeScript + Vite + Canvas 2D, Node for tooling and tests (Vitest); no paid services, runs fully locally

## Becoming a plugin
Core logic lives in a dependency-free src/core module (board, tide, currents, RNG, solver) with no DOM imports; the web app is a thin shell over it. To wrap as a plugin, expose the core as an ES module (or npm package) with a small API (createGame(seed), tick(), moveThread(), state()) and let any host render it; the same core can be embedded in an iframe, a Tauri app, or another web game.

## Steps
- [x] 1. Scaffold project: npm init, install Vite, TypeScript, Vitest; add npm scripts (dev, build, test); verify `npm test` runs a passing smoke test
- [x] 2. Implement deterministic RNG and daily-seed generator in src/core (date -> seed -> board layout); add unit tests for seed stability
- [x] 3. Implement board model and thread routing rules in src/core (grid, sources, sinks, legal moves); add unit tests for routing constraints
- [x] 4. Implement tide mechanic: water level rises per tick, floods cells, triggers reroute events; add unit tests for tide schedule
- [x] 5. Implement moving currents: flow-field cells that push threads or block movement per tick; add unit tests for current interactions
- [x] 6. Implement game loop and state machine (menu, playing, won, lost) in src/core; add unit tests for win/loss conditions
- [x] 7. Build canvas renderer and input handling in src/web (grid, threads, tide overlay, currents); verify visually in dev server
- [x] 8. Wire daily seed mode: read date, generate puzzle, render, persist best time in localStorage; verify daily seed changes with date
- [x] 9. Add free-play mode with custom seed input and difficulty selector; verify custom seed reproduces identical board
- [x] 10. Add score/streak system and local persistence; verify streak increments and resets correctly
- [x] 11. Add replay/share: encode seed and moves in URL hash; verify loading a shared URL reproduces the game
- [x] 12. Add keyboard and touch controls; verify playable on desktop and mobile viewport
- [x] 13. Add accessibility and polish: focus states, reduced-motion mode, color-contrast check; verify no console errors
- [x] 14. Write README: how to run (npm install, npm run dev, npm test), how to build, how to turn the core into a plugin (ES module API, host integration), and license
- [x] 15. Fix package.json main/exports and add a built ES-module entry for src/core with a proper exports map
- [x] 16. Make encodeShare/decodeShare thread-specific for auto/step actions and verify multi-thread replay fidelity
- [x] 17. Reset CurrentTracker state in Game.reset() and add a regression test
- [ ] 18. Align plan/README API wording (createGame/state vs new Game/game.state) or expose a createGame facade
