// TideWeave web shell: wires core Game to canvas renderer and input.
import { Game, dateToSeed, customSeedToSeed, normalizeDate, encodeShare, decodeShare, type Point, type ShareAction } from '../core';
import { loadBest, saveBest, formatMs } from './daily';
import { loadFreeplayBest, saveFreeplayBest } from './freeplay';
import { loadStreak, recordWin, checkStreak, computeScore, type StreakRecord } from './score';
import { Renderer } from './render';
import { moveCursor, type Cursor, type Dir } from './keyboard';

type Mode = 'daily' | 'freeplay';
type Difficulty = 'easy' | 'normal' | 'hard';

const app = document.getElementById('app')!;
app.innerHTML = `
  <div class="shell">
    <header>
      <h1>TideWeave</h1>
      <div class="meta">
        <span id="modeLabel"></span>
        <span id="seedLabel"></span>
        <span id="bestLabel"></span>
        <span id="tickLabel"></span>
        <span id="tideLabel"></span>
        <span id="streakLabel"></span>
        <span id="scoreLabel"></span>
      </div>
    </header>
    <div class="modebar">
      <label>Mode
        <select id="modeSelect">
          <option value="daily">Daily</option>
          <option value="freeplay">Free-play</option>
        </select>
      </label>
      <label id="seedWrap" hidden>Seed
        <input id="seedInput" type="text" maxlength="64" placeholder="my-seed" autocomplete="off" />
      </label>
      <label>Difficulty
        <select id="diffSelect">
          <option value="easy">Easy</option>
          <option value="normal" selected>Normal</option>
          <option value="hard">Hard</option>
        </select>
      </label>
      <button id="loadBtn">Load</button>
    </div>
    <main>
      <canvas id="board" aria-label="TideWeave board. Use arrow keys to move cursor, Enter to select and route threads." role="img" tabindex="0"></canvas>
    </main>
    <footer>
      <div class="controls">
        <button id="startBtn">Start</button>
        <button id="stepBtn">Step</button>
        <button id="autoBtn">Auto-solve</button>
        <button id="resetBtn">Reset</button>
      </div>
      <div class="dpad" role="group" aria-label="Move cursor">
        <span></span><button data-dir="up" aria-label="Move cursor up">▲</button><span></span>
        <button data-dir="left" aria-label="Move cursor left">◀</button><button data-dir="down" aria-label="Move cursor down">▼</button><button data-dir="right" aria-label="Move cursor right">▶</button>
      </div>
      <p class="hint">Click/tap a thread to select it, then tap cells to reroute. Arrows move cursor, Enter selects/confirms, Space steps, R resets.</p>
      <p id="status" class="status" aria-live="polite"></p>
    </footer>
  </div>
`;

const canvas = document.getElementById('board') as HTMLCanvasElement;
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
function reducedMotion(): boolean { return motionQuery.matches; }
const renderer = new Renderer(canvas, 56);

const modeSelect = document.getElementById('modeSelect') as HTMLSelectElement;
const seedWrap = document.getElementById('seedWrap')!;
const seedInput = document.getElementById('seedInput') as HTMLInputElement;
const diffSelect = document.getElementById('diffSelect') as HTMLSelectElement;
const loadBtn = document.getElementById('loadBtn') as HTMLButtonElement;
const modeLabel = document.getElementById('modeLabel')!;
const seedLabelEl = document.getElementById('seedLabel')!;
const bestLabel = document.getElementById('bestLabel')!;
const tickLabel = document.getElementById('tickLabel')!;
const tideLabel = document.getElementById('tideLabel')!;
const streakLabel = document.getElementById('streakLabel')!;
const scoreLabel = document.getElementById('scoreLabel')!;
const startBtn = document.getElementById('startBtn') as HTMLButtonElement;
const stepBtn = document.getElementById('stepBtn') as HTMLButtonElement;
const autoBtn = document.getElementById('autoBtn') as HTMLButtonElement;
const resetBtn = document.getElementById('resetBtn') as HTMLButtonElement;

const today = normalizeDate(new Date());
checkStreak(localStorage, today);

let mode: Mode = 'daily';
let difficulty: Difficulty = 'normal';
let seedLabel = today;
let seed = dateToSeed(today);
let game = new Game(seed, { size: 9, difficulty });
renderer.resize(game.model.size);

let selected: number | null = null;
let cursor: Cursor | null = null;
let hover: Point | null = null;
let drawing = false;
let drawPath: Point[] = [];
let savedForWin = false;
let startTime: number | null = null;
let elapsedMs = 0;
let actions: ShareAction[] = [];

function currentBest(): number | null {
  if (mode === 'daily') return loadBest(localStorage, today)?.bestMs ?? null;
  return loadFreeplayBest(localStorage, seedLabel, difficulty)?.bestMs ?? null;
}


function recordAction(a: ShareAction): void {
  actions.push(a);
  writeHash();
}

function writeHash(): void {
  const hash = encodeShare({ mode, seedLabel, difficulty, actions });
  const url = `${location.pathname}${location.search}#${hash}`;
  history.replaceState(null, '', url);
}

function loadFromHash(): boolean {
  const d = decodeShare(location.hash);
  if (!d) return false;
  mode = d.mode;
  difficulty = d.difficulty;
  seedLabel = d.seedLabel;
  seed = d.mode === 'daily' ? dateToSeed(d.seedLabel) : customSeedToSeed(d.seedLabel);
  modeSelect.value = d.mode;
  diffSelect.value = d.difficulty;
  if (d.mode === 'freeplay') seedInput.value = d.seedLabel;
  seedWrap.hidden = d.mode !== 'freeplay';
  game = new Game(seed, { size: 9, difficulty });
  renderer.resize(game.model.size);
  actions = [...d.actions];
  for (const a of actions) {
    if (a.type === 'start') game.start();
    else if (a.type === 'step') game.step();
    else if (a.type === 'auto') {
      if (a.threadId === -1) { for (const t of game.model.threads) game.autoSolve(t.id); }
      else game.autoSolve(a.threadId);
    }
    else { try { game.setPath(a.threadId, a.path); } catch { /* ignore invalid replay action */ } }
  }
  startTime = null; elapsedMs = 0; savedForWin = false;
  selected = null; hover = null; drawing = false; drawPath = [];
  return true;
}

function refreshHud(): void {
  modeLabel.textContent = mode === 'daily' ? `Daily ${today}` : `Free-play`;
  seedLabelEl.textContent = `Seed ${seedLabel} (${seed})`;
  const best = currentBest();
  bestLabel.textContent = best !== null ? `Best ${formatMs(best)}` : 'Best —';
  const live = startTime !== null && game.phase === 'playing' ? Date.now() - startTime : elapsedMs;
  tickLabel.textContent = `Tick ${game.tickCount} · ${formatMs(live)}`;
  tideLabel.textContent = `Tide ${game.tide.level(game.tickCount)}`;
  const st = loadStreak(localStorage);
  streakLabel.textContent = `Streak ${st.current} (best ${st.best})`;
  scoreLabel.textContent = st.lastScore > 0 ? `Score ${st.lastScore}` : '';
}

function setStatus(msg: string): void {
  const el = document.getElementById('status');
  if (el) el.textContent = msg;
}

let lastPhase: string | null = null;
function redraw(): void {
  renderer.render(game, selected, hover, drawPath, cursor, reducedMotion());
  if (game.phase === 'won' && !savedForWin && startTime !== null) {
    elapsedMs = Date.now() - startTime;
    if (mode === 'daily') saveBest(localStorage, today, seed, elapsedMs);
    else saveFreeplayBest(localStorage, seedLabel, difficulty, seed, elapsedMs);
    const st = loadStreak(localStorage);
    const score = computeScore(game.tickCount, elapsedMs, st.current);
    recordWin(localStorage, today, score);
    savedForWin = true;
  }
  if (game.phase !== 'won') savedForWin = false;
  if (game.phase !== lastPhase) {
    if (game.phase === 'won') setStatus('Won! All threads woven.');
    else if (game.phase === 'lost') setStatus('Lost. The tide closed in.');
    lastPhase = game.phase;
  }
  refreshHud();
}

function startGame(): void {
  if (game.phase === 'menu') {
    startTime = Date.now(); recordAction({ type: 'start' });
    const src = game.model.threads[0]?.source;
    if (src) cursor = { x: src.x, y: src.y };
  }
  game.start();
  setStatus('Game started');
  redraw();
}

function stepGame(): void {
  if (game.phase !== 'playing') return;
  game.step();
  recordAction({ type: 'step' });
  redraw();
}

function autoSolve(): void {
  if (game.phase !== 'playing') return;
  for (const t of game.model.threads) {
    if (game.autoSolve(t.id)) recordAction({ type: 'auto', threadId: t.id });
  }
  redraw();
}

function resetGame(): void {
  game.reset();
  actions = [];
  writeHash();
  startTime = null; elapsedMs = 0; savedForWin = false;
  selected = null; drawing = false; drawPath = []; cursor = null;
  redraw();
}

function loadGame(): void {
  mode = modeSelect.value as Mode;
  difficulty = diffSelect.value as Difficulty;
  if (mode === 'daily') {
    seedLabel = today;
    seed = dateToSeed(today);
  } else {
    const label = seedInput.value.trim();
    if (!label) { seedInput.focus(); return; }
    seedLabel = label;
    seed = customSeedToSeed(label);
  }
  game = new Game(seed, { size: 9, difficulty });
  renderer.resize(game.model.size);
  selected = null; hover = null; drawing = false; drawPath = [];
  startTime = null; elapsedMs = 0; savedForWin = false;
  actions = [];
  writeHash();
  seedWrap.hidden = mode !== 'freeplay';
  redraw();
}

startBtn.addEventListener('click', startGame);
stepBtn.addEventListener('click', stepGame);
autoBtn.addEventListener('click', autoSolve);
resetBtn.addEventListener('click', resetGame);
loadBtn.addEventListener('click', loadGame);
seedInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') loadGame(); });
modeSelect.addEventListener('change', () => {
  seedWrap.hidden = modeSelect.value !== 'freeplay';
});

canvas.addEventListener('pointerdown', (e) => {
  const p = renderer.cellFromEvent(e);
  if (!p) return;
  cursor = { x: p.x, y: p.y };
  if (game.phase === 'menu') { startGame(); return; }
  if (game.phase !== 'playing') return;
  const id = renderer.threadAt(game, p);
  if (id !== null && !drawing) {
    selected = id;
    drawing = true;
    drawPath = [{ ...game.model.threads[id].source }];
    redraw();
    return;
  }
  if (drawing && selected !== null) {
    const thread = game.model.threads[selected];
    const last = drawPath[drawPath.length - 1];
    const d = Math.abs(p.x - last.x) + Math.abs(p.y - last.y);
    if (d === 1) {
      drawPath.push({ ...p });
      redraw();
    } else if (p.x === thread.sink.x && p.y === thread.sink.y) {
      const path = [...drawPath];
      let cur = { ...last };
      while (cur.x !== p.x || cur.y !== p.y) {
        if (cur.x !== p.x) cur = { x: cur.x + Math.sign(p.x - cur.x), y: cur.y };
        else cur = { x: cur.x, y: cur.y + Math.sign(p.y - cur.y) };
        path.push({ ...cur });
      }
      try {
        game.setPath(selected, path);
        recordAction({ type: 'path', threadId: selected, path: path.map(p => ({ ...p })) });
        drawing = false; drawPath = []; selected = null;
      } catch { /* keep drawing */ }
      redraw();
    }
  }
});

canvas.addEventListener('pointermove', (e) => {
  const p = renderer.cellFromEvent(e);
  hover = p;
  redraw();
});
canvas.addEventListener('pointerleave', () => { hover = null; redraw(); });

function cursorAction(): void {
  if (game.phase === 'menu') { startGame(); return; }
  if (game.phase !== 'playing' || !cursor) return;
  const p = cursor;
  if (!drawing) {
    const id = renderer.threadAt(game, p);
    if (id !== null) {
      selected = id; drawing = true;
      drawPath = [{ ...game.model.threads[id].source }];
      setStatus(`Thread ${id + 1} selected`);
      redraw();
    } else {
      setStatus('No thread at cursor');
    }
    return;
  }
  if (selected === null) return;
  const thread = game.model.threads[selected];
  const last = drawPath[drawPath.length - 1];
  const d = Math.abs(p.x - last.x) + Math.abs(p.y - last.y);
  if (d === 1) {
    drawPath.push({ ...p });
    setStatus('Path extended');
    redraw();
  } else if (p.x === thread.sink.x && p.y === thread.sink.y) {
    const path = [...drawPath];
    let cur = { ...last };
    while (cur.x !== p.x || cur.y !== p.y) {
      if (cur.x !== p.x) cur = { x: cur.x + Math.sign(p.x - cur.x), y: cur.y };
      else cur = { x: cur.x, y: cur.y + Math.sign(p.y - cur.y) };
      path.push({ ...cur });
    }
    try {
      game.setPath(selected, path);
      recordAction({ type: 'path', threadId: selected, path: path.map(q => ({ ...q })) });
      setStatus(`Thread ${selected + 1} routed`);
      drawing = false; drawPath = []; selected = null;
    } catch { setStatus('Invalid path'); }
    redraw();
  }
}

window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
  const size = game.model.size;
  if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    e.preventDefault();
    if (!cursor) cursor = { x: 0, y: 0 };
    const dir: Dir = e.code === 'ArrowUp' ? 'up' : e.code === 'ArrowDown' ? 'down' : e.code === 'ArrowLeft' ? 'left' : 'right';
    cursor = moveCursor(cursor, dir, size);
    redraw();
  } else if (e.code === 'Space') { e.preventDefault(); stepGame(); }
  else if (e.code === 'Enter') { e.preventDefault(); cursorAction(); }
  else if (e.code === 'KeyR') { resetGame(); }
  else if (e.code === 'Escape') { if (drawing) { drawing = false; drawPath = []; selected = null; setStatus('Reroute cancelled'); redraw(); } }
});

document.querySelectorAll('.dpad button').forEach((btn) => {
  btn.addEventListener('click', () => {
    const dir = (btn as HTMLButtonElement).dataset.dir as Dir;
    if (!cursor) cursor = { x: 0, y: 0 };
    cursor = moveCursor(cursor, dir, game.model.size);
    redraw();
  });
});

motionQuery.addEventListener?.('change', () => redraw());

let timer: number | null = null;
function ensureTimer(): void {
  if (timer !== null) return;
  timer = window.setInterval(() => {
    if (game.phase === 'playing') { game.step(); redraw(); }
  }, 900);
}
startBtn.addEventListener('click', ensureTimer);

if (!loadFromHash()) {
  seedWrap.hidden = true;
}
redraw();
