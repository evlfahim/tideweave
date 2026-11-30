# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-11-30

First public release.

### Added
- Grid-based weaving board with threads routed from source to sink
- Rising tide mechanic: water level climbs per tick, flooding cells and forcing reroutes
- Moving currents: animated flow fields that push or block threads each tick
- Daily seed mode: deterministic puzzle generated from the date, shareable via URL
- Free-play mode with custom seeds and easy / normal / hard difficulty
- Score and streak system with localStorage persistence
- Deterministic replay: same seed reproduces the exact board and tide schedule
- Keyboard and touch input, responsive canvas rendering
- Pure, dependency-free core (`src/core`) decoupled from the DOM, with a plugin-ready ES-module API (`createGame`, `tick`, `moveThread`, `state`)
- Daily leaderboard-lite: local best times per seed
- URL-hash share/replay with thread-specific actions
- Reduced-motion support, focus states, and color-contrast-checked UI
