import { describe, it, expect } from 'vitest';
import { VERSION } from '../src/core';

describe('smoke', () => {
  it('core module loads', () => {
    expect(VERSION).toBe('0.1.0');
  });
});
