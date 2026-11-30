// Canvas renderer for TideWeave (DOM-only, no core imports beyond types).
import type { Game } from '../core';
import { key } from '../core';
import { COLORS } from './theme';

export interface RenderOptions {
  cellSize?: number;
  dpr?: number;
}

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cellSize: number;
  private size = 0;

  constructor(canvas: HTMLCanvasElement, cellSize = 56) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D not supported');
    this.ctx = ctx;
    this.cellSize = cellSize;
  }

  resize(size: number, dpr = window.devicePixelRatio || 1): void {
    this.size = size;
    const px = this.cellSize * size;
    this.canvas.width = px * dpr;
    this.canvas.height = px * dpr;
    this.canvas.style.width = `${px}px`;
    this.canvas.style.height = `${px}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  cellFromEvent(e: MouseEvent | Touch): { x: number; y: number } | null {
    if (!this.size) return null;
    const rect = this.canvas.getBoundingClientRect();
    const cell = rect.width / this.size;
    const gx = Math.floor((e.clientX - rect.left) / cell);
    const gy = Math.floor((e.clientY - rect.top) / cell);
    return { x: gx, y: gy };
  }

  render(game: Game, selectedThread: number | null, hover: { x: number; y: number } | null, drawPath: { x: number; y: number }[] = [], cursor: { x: number; y: number } | null = null, reducedMotion = false): void {
    const model = game.model;
    const size = model.size;
    const cell = this.cellSize;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, size * cell, size * cell);

    // Background
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, size * cell, size * cell);

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= size; i++) {
      ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, size * cell); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(size * cell, i * cell); ctx.stroke();
    }

    // Tide overlay (bottom rows)
    const level = game.tide.level(game.tickCount);
    if (level > 0) {
      const waterY = (size - level) * cell;
      const grad = ctx.createLinearGradient(0, waterY, 0, size * cell);
      grad.addColorStop(0, 'rgba(30,120,200,0.35)');
      grad.addColorStop(1, 'rgba(20,80,160,0.75)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, waterY, size * cell, level * cell);
      // wavy surface line
      ctx.strokeStyle = 'rgba(140,210,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= size * cell; x += 8) {
        const y = waterY + (reducedMotion ? 0 : Math.sin((x / 24) + game.tickCount * 0.6) * 3);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Currents
    if (game.currents) {
      for (const c of game.currents.currentField.list()) {
        const cx = c.x * cell + cell / 2;
        const cy = c.y * cell + cell / 2;
        if (c.kind === 'block') {
          ctx.fillStyle = 'rgba(255,120,120,0.25)';
          ctx.fillRect(c.x * cell + 3, c.y * cell + 3, cell - 6, cell - 6);
          ctx.strokeStyle = 'rgba(255,150,150,0.8)';
          ctx.strokeRect(c.x * cell + 3, c.y * cell + 3, cell - 6, cell - 6);
        } else {
          const arrow: [number, number] = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }[c.dir] as [number, number];
          ctx.strokeStyle = 'rgba(120,220,255,0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx - arrow[0] * cell * 0.22, cy - arrow[1] * cell * 0.22);
          ctx.lineTo(cx + arrow[0] * cell * 0.22, cy + arrow[1] * cell * 0.22);
          ctx.stroke();
          // arrowhead
          const hx = cx + arrow[0] * cell * 0.22, hy = cy + arrow[1] * cell * 0.22;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx - arrow[0] * 6 - arrow[1] * 5, hy - arrow[1] * 6 + arrow[0] * 5);
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx - arrow[0] * 6 + arrow[1] * 5, hy - arrow[1] * 6 - arrow[0] * 5);
          ctx.stroke();
        }
      }
    }

    // Obstacles
    for (const o of model.obstacles) {
      ctx.fillStyle = COLORS.obstacle;
      ctx.fillRect(o.x * cell + 4, o.y * cell + 4, cell - 8, cell - 8);
      ctx.strokeStyle = COLORS.obstacleEdge;
      ctx.strokeRect(o.x * cell + 4, o.y * cell + 4, cell - 8, cell - 8);
    }

    // Sources / sinks
    for (const s of model.sources) {
      this.drawEndpoint(s.x, s.y, COLORS.source, 'S');
    }
    for (const s of model.sinks) {
      this.drawEndpoint(s.x, s.y, COLORS.sink, 'K');
    }

    // Threads
    const palette = COLORS.threads;
    for (const t of model.threads) {
      const color = palette[t.id % palette.length];
      const selected = t.id === selectedThread;
      ctx.strokeStyle = color;
      ctx.lineWidth = selected ? 7 : 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = selected ? 1 : 0.85;
      ctx.beginPath();
      t.path.forEach((p: { x: number; y: number }, i: number) => {
        const px = p.x * cell + cell / 2, py = p.y * cell + cell / 2;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.globalAlpha = 1;
      // endpoints
      for (const p of [t.path[0], t.path[t.path.length - 1]]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(p.x * cell + cell / 2, p.y * cell + cell / 2, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // In-progress draw path
    if (drawPath.length > 1) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      drawPath.forEach((p: { x: number; y: number }, i: number) => {
        const px = p.x * cell + cell / 2, py = p.y * cell + cell / 2;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Keyboard cursor
    if (cursor && cursor.x >= 0 && cursor.y >= 0 && cursor.x < size && cursor.y < size) {
      ctx.strokeStyle = COLORS.cursor;
      ctx.lineWidth = 3;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(cursor.x * cell + 2, cursor.y * cell + 2, cell - 4, cell - 4);
      ctx.setLineDash([]);
    }

    // Hover highlight
    if (hover && hover.x >= 0 && hover.y >= 0 && hover.x < size && hover.y < size) {
      ctx.strokeStyle = COLORS.hover;
      ctx.lineWidth = 2;
      ctx.strokeRect(hover.x * cell + 1, hover.y * cell + 1, cell - 2, cell - 2);
    }

    // Phase banner
    if (game.phase === 'won' || game.phase === 'lost') {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, 0, size * cell, size * cell);
      ctx.fillStyle = game.phase === 'won' ? COLORS.won : COLORS.lost;
      ctx.font = `bold ${Math.round(cell * 0.7)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(game.phase === 'won' ? 'WOVEN!' : 'SWAMPED', (size * cell) / 2, (size * cell) / 2 - 10);
      ctx.fillStyle = '#fff';
      ctx.font = `${Math.round(cell * 0.3)}px system-ui, sans-serif`;
      ctx.fillText(game.phase === 'won' ? 'All threads reach their sinks' : 'The tide closed in', (size * cell) / 2, (size * cell) / 2 + cell * 0.45);
    }
  }

  private drawEndpoint(x: number, y: number, color: string, label: string): void {
    const cell = this.cellSize;
    const cx = x * cell + cell / 2, cy = y * cell + cell / 2;
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, cell * 0.32, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = COLORS.bg;
    this.ctx.font = `bold ${Math.round(cell * 0.34)}px system-ui, sans-serif`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(label, cx, cy + 1);
  }

  threadAt(game: Game, p: { x: number; y: number }): number | null {
    for (const t of game.model.threads) {
      if (t.path.some((q: { x: number; y: number }) => q.x === p.x && q.y === p.y)) return t.id;
    }
    return null;
  }
}
