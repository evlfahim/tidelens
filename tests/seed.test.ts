import { describe, it, expect } from 'vitest';
import { formatDate, hashString, dailySeed, parseHash, formatHash, mulberry32 } from '../src/core/seed';

describe('seed', () => {
  it('formats dates as YYYY-MM-DD', () => {
    expect(formatDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
  it('hashString is deterministic and 32-bit', () => {
    expect(hashString('tidelens:2026-12-02')).toBe(hashString('tidelens:2026-12-02'));
    expect(hashString('x')).toBeGreaterThanOrEqual(0);
    expect(hashString('x')).toBeLessThanOrEqual(0xffffffff);
  });
  it('dailySeed is stable per date', () => {
    const a = dailySeed('2026-12-02');
    const b = dailySeed('2026-12-02');
    expect(a.seed).toBe(b.seed);
    expect(a.date).toBe('2026-12-02');
    expect(dailySeed('2026-12-03').seed).not.toBe(a.seed);
  });
  it('dailySeed rejects bad dates', () => {
    expect(() => dailySeed('12/02/2026')).toThrow();
  });
  it('parseHash parses date and numeric seeds', () => {
    expect(parseHash('#seed=2026-12-02')).toEqual({ seed: dailySeed('2026-12-02').seed, date: '2026-12-02' });
    expect(parseHash('#seed=12345')).toEqual({ seed: 12345 });
    expect(parseHash('seed=42')).toEqual({ seed: 42 });
    expect(parseHash('#seed=abc')).toBeNull();
    expect(parseHash('')).toBeNull();
  });
  it('formatHash round-trips', () => {
    const h = formatHash(dailySeed('2026-12-02').seed, '2026-12-02');
    expect(h).toBe('#seed=2026-12-02');
    expect(parseHash(h)?.date).toBe('2026-12-02');
  });
  it('mulberry32 is deterministic in [0,1)', () => {
    const r1 = mulberry32(7); const r2 = mulberry32(7);
    for (let i = 0; i < 100; i++) {
      const v = r1();
      expect(v).toBe(r2());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
