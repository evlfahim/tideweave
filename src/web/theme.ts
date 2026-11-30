// Accessible color palette for the canvas renderer.
export const COLORS = {
  bg: '#0e2233',
  grid: 'rgba(255,255,255,0.06)',
  source: '#4df09a',
  sink: '#ffcf5c',
  threads: ['#ff6b6b', '#5fe0d4', '#c77dff', '#ffd166'],
  obstacle: '#3a3f4a',
  obstacleEdge: '#596070',
  cursor: '#7fd4ff',
  hover: 'rgba(255,255,255,0.35)',
  won: '#4df09a',
  lost: '#ff6b6b',
} as const;

export function relativeLuminance(hex: string): number {
  const c = hex.replace('#', '');
  const f = (i: number) => {
    const v = parseInt(c.substr(i, 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(2) + 0.7152 * f(0) + 0.0722 * f(4);
}

export function contrastRatio(a: string, b: string): number {
  const l1 = relativeLuminance(a), l2 = relativeLuminance(b);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}
