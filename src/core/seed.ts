// TideLens seed utilities: daily seeds and URL-hash parsing.

export interface DailySeed {
  date: string; // YYYY-MM-DD
  seed: number; // 32-bit unsigned integer
}

/** Format a Date as YYYY-MM-DD (local time). */
export function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** FNV-1a 32-bit hash of a string. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Build a daily seed from a date string (YYYY-MM-DD) or Date. */
export function dailySeed(input: string | Date): DailySeed {
  const date = typeof input === 'string' ? input : formatDate(input);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`Invalid date format (expected YYYY-MM-DD): ${date}`);
  }
  return { date, seed: hashString(`tidelens:${date}`) };
}

/** Parse a URL hash like "#seed=2026-12-02" or "#seed=12345". Returns null if absent/invalid. */
export function parseHash(hash: string): { seed: number; date?: string } | null {
  const m = /^#?seed=([^&]+)/.exec(hash.trim());
  if (!m) return null;
  const raw = m[1];
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const d = dailySeed(raw);
    return { seed: d.seed, date: d.date };
  }
  if (/^\d{1,10}$/.test(raw)) {
    const n = Number(raw);
    if (n >= 0 && n <= 0xffffffff) return { seed: n };
  }
  return null;
}

/** Build a URL hash string for a seed/date. */
export function formatHash(seed: number, date?: string): string {
  if (date) return `#seed=${date}`;
  return `#seed=${seed >>> 0}`;
}

/** Deterministic PRNG (mulberry32) from a seed. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Build the shareable URL hash for today's daily run. */
export function dailyHash(now: Date = new Date()): string {
  const d = dailySeed(now);
  return formatHash(d.seed, d.date);
}

/** Resolve a shareable hash into a run descriptor (seed + optional date). */
export function runFromHash(hash: string): { seed: number; date?: string } {
  const parsed = parseHash(hash);
  if (parsed) return parsed;
  const d = dailySeed(new Date());
  return { seed: d.seed, date: d.date };
}
