// TideWeave web shell: wires core Game to canvas renderer and input.
import { Game, dateToSeed, normalizeDate, type Point } from '../core';
import { loadBest, saveBest, formatMs } from './daily';
import { Renderer } from './render';

const app = document.getElementById('app')!;
app.innerHTML = `
  <div class="shell">
    <header>
      <h1>TideWeave</h1>
      <div class="meta">
        <span id="dateLabel"></span>
        <span id="seedLabel"></span>
        <span id="bestLabel"></span>
        <span id="tickLabel"></span>
        <span id="tideLabel"></span>
      </div>
    </header>
    <main>
      <canvas id="board" aria-label="TideWeave board" role="img"></canvas>
    </main>
    <footer>
      <div class="controls">
        <button id="startBtn">Start</button>
        <button id="stepBtn">Step</button>
        <button id="autoBtn">Auto-solve</button>
        <button id="resetBtn">Reset</button>
      </div>
      <p class="hint">Click a thread to select it, then click cells to reroute. Space = step, Enter = start.</p>
    </footer>
  </div>
`;

const canvas = document.getElementById('board') as HTMLCanvasElement;
const renderer = new Renderer(canvas, 56);
const today = normalizeDate(new Date());
const seed = dateToSeed(today);
const game = new Game(seed, { size: 9, difficulty: 'normal' });
renderer.resize(game.model.size);

let selected: number | null = null;
let hover: Point | null = null;
let drawing = false;
let drawPath: Point[] = [];

const dateLabel = document.getElementById('dateLabel')!;
const bestLabel = document.getElementById('bestLabel')!;
const seedLabel = document.getElementById('seedLabel')!;
const tickLabel = document.getElementById('tickLabel')!;
const tideLabel = document.getElementById('tideLabel')!;
const startBtn = document.getElementById('startBtn') as HTMLButtonElement;
const stepBtn = document.getElementById('stepBtn') as HTMLButtonElement;
const autoBtn = document.getElementById('autoBtn') as HTMLButtonElement;
const resetBtn = document.getElementById('resetBtn') as HTMLButtonElement;

let savedForWin = false;
let startTime: number | null = null;
let elapsedMs = 0;

function refreshHud(): void {
  dateLabel.textContent = `Daily ${today}`;
  seedLabel.textContent = `Seed ${seed}`;
  const best = loadBest(localStorage, today);
  bestLabel.textContent = best ? `Best ${formatMs(best.bestMs)}` : 'Best —';
  const live = startTime !== null && game.phase === 'playing' ? Date.now() - startTime : elapsedMs;
  tickLabel.textContent = `Tick ${game.tick} · ${formatMs(live)}`;
  tideLabel.textContent = `Tide ${game.tide.level(game.tick)}`;
}

function redraw(): void {
  renderer.render(game, selected, hover, drawPath);
  if (game.phase === 'won' && !savedForWin && startTime !== null) {
    elapsedMs = Date.now() - startTime;
    saveBest(localStorage, today, seed, elapsedMs);
    savedForWin = true;
  }
  if (game.phase !== 'won') savedForWin = false;
  refreshHud();
}

function startGame(): void {
  if (game.phase === 'menu') startTime = Date.now();
  game.start();
  redraw();
}

function stepGame(): void {
  if (game.phase !== 'playing') return;
  game.step();
  redraw();
}

function autoSolve(): void {
  if (game.phase !== 'playing') return;
  for (const t of game.model.threads) game.autoSolve(t.id);
  redraw();
}

function resetGame(): void {
  game.reset();
  startTime = null; elapsedMs = 0; savedForWin = false;
  selected = null;
  drawing = false;
  drawPath = [];
  redraw();
}

startBtn.addEventListener('click', startGame);
stepBtn.addEventListener('click', stepGame);
autoBtn.addEventListener('click', autoSolve);
resetBtn.addEventListener('click', resetGame);

// Canvas input: click thread to select; click cells to extend path; double-click to commit
canvas.addEventListener('pointerdown', (e) => {
  const p = renderer.cellFromEvent(e);
  if (!p) return;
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
      // jump to sink: insert straight line
      const path = [...drawPath];
      let cur = { ...last };
      while (cur.x !== p.x || cur.y !== p.y) {
        if (cur.x !== p.x) cur = { x: cur.x + Math.sign(p.x - cur.x), y: cur.y };
        else cur = { x: cur.x, y: cur.y + Math.sign(p.y - cur.y) };
        path.push({ ...cur });
      }
      try {
        game.setPath(selected, path);
        drawing = false;
        drawPath = [];
        selected = null;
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

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); stepGame(); }
  else if (e.code === 'Enter') { startGame(); }
  else if (e.code === 'KeyR') { resetGame(); }
});

// Auto-step timer while playing
let timer: number | null = null;
function ensureTimer(): void {
  if (timer !== null) return;
  timer = window.setInterval(() => {
    if (game.phase === 'playing') { game.step(); redraw(); }
  }, 900);
}
startBtn.addEventListener('click', ensureTimer);

redraw();
