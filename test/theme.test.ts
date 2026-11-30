import { describe, it, expect } from 'vitest';
import { COLORS, contrastRatio } from '../src/web/theme';

describe('theme contrast', () => {
  it('thread colors meet 4.5:1 on board background', () => {
    for (const c of COLORS.threads) {
      expect(contrastRatio(c, COLORS.bg)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('source and sink meet 4.5:1 on board background', () => {
    expect(contrastRatio(COLORS.source, COLORS.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(COLORS.sink, COLORS.bg)).toBeGreaterThanOrEqual(4.5);
  });
  it('won/lost banner colors meet 4.5:1 on board background', () => {
    expect(contrastRatio(COLORS.won, COLORS.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(COLORS.lost, COLORS.bg)).toBeGreaterThanOrEqual(4.5);
  });
});
