// Replay/share: encode seed + moves into a URL hash (no DOM).
import type { Point } from './board.js';

export type ShareMode = 'daily' | 'freeplay';
export type ShareDifficulty = 'easy' | 'normal' | 'hard';

export type ShareAction =
  | { type: 'start' }
  | { type: 'step'; threadId?: number }
  | { type: 'auto'; threadId: number }
  | { type: 'path'; threadId: number; path: Point[] };

export interface ShareState {
  mode: ShareMode;
  seedLabel: string;
  difficulty: ShareDifficulty;
  actions: ShareAction[];
}

function encodePath(path: Point[]): string {
  return path.map(p => `${p.x}:${p.y}`).join('~');
}

function decodePath(s: string): Point[] | null {
  const pts: Point[] = [];
  for (const part of s.split('~')) {
    const m = /^(\d+):(\d+)$/.exec(part);
    if (!m) return null;
    pts.push({ x: Number(m[1]), y: Number(m[2]) });
  }
  return pts.length ? pts : null;
}

function encodeAction(a: ShareAction): string {
  if (a.type === 'start') return 'S';
  if (a.type === 'step') return a.threadId === undefined ? 's' : `s${a.threadId}`;
  if (a.type === 'auto') return `a${a.threadId}`;
  return `p${a.threadId}:${encodePath(a.path)}`;
}

function decodeAction(s: string): ShareAction | null {
  if (s === 'S') return { type: 'start' };
  if (s === 's') return { type: 'step' };
  const stepM = /^s(\d+)$/.exec(s);
  if (stepM) return { type: 'step', threadId: Number(stepM[1]) };
  // Legacy 'a' (no id) means "auto-solve all threads"; threadId -1 marks that.
  if (s === 'a') return { type: 'auto', threadId: -1 };
  const autoM = /^a(\d+)$/.exec(s);
  if (autoM) return { type: 'auto', threadId: Number(autoM[1]) };
  const m = /^p(\d+):(.+)$/.exec(s);
  if (!m) return null;
  const path = decodePath(m[2]);
  if (!path) return null;
  return { type: 'path', threadId: Number(m[1]), path };
}

/** Encode a share state into a URL hash (without the leading '#'). */
export function encodeShare(state: ShareState): string {
  const parts = [
    `mode=${state.mode}`,
    `seed=${encodeURIComponent(state.seedLabel)}`,
    `diff=${state.difficulty}`,
    `a=${state.actions.map(encodeAction).join(';')}`,
  ];
  return parts.join('&');
}

/** Decode a URL hash (with or without leading '#'). Returns null if invalid. */
export function decodeShare(hash: string): ShareState | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!raw) return null;
  const params = new URLSearchParams(raw);
  const mode = params.get('mode');
  const seedLabel = params.get('seed');
  const difficulty = params.get('diff');
  const actionsRaw = params.get('a') ?? '';
  if (mode !== 'daily' && mode !== 'freeplay') return null;
  if (!seedLabel) return null;
  if (difficulty !== 'easy' && difficulty !== 'normal' && difficulty !== 'hard') return null;
  const actions: ShareAction[] = [];
  if (actionsRaw) {
    for (const part of actionsRaw.split(';')) {
      const a = decodeAction(part);
      if (!a) return null;
      actions.push(a);
    }
  }
  return { mode, seedLabel, difficulty, actions };
}
