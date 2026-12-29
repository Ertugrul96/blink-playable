import { LEVELS } from '../logic/levels';

const KEY = 'blink.stars.2';

/** Best stars per level. Lives in the browser when it may, and in memory when it may not. */
export class Progress {
  private stars: number[] = [];

  constructor() {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      if (Array.isArray(saved)) this.stars = saved.slice(0, LEVELS.length).map((s) => Math.min(3, Math.max(0, Number(s) || 0)));
    } catch { /* Sandboxed frames block storage. The game just starts fresh. */ }
  }

  /** The first level that is not solved yet. */
  get next(): number {
    let level = 0;
    while (level < LEVELS.length && this.stars[level]) level++;
    return Math.min(level, LEVELS.length - 1);
  }

  get total(): number {
    return this.stars.reduce((sum, s) => sum + (s || 0), 0);
  }

  of(level: number): number {
    return this.stars[level] || 0;
  }

  record(level: number, stars: number): void {
    this.stars[level] = Math.max(this.of(level), stars);
    try {
      localStorage.setItem(KEY, JSON.stringify(Array.from(this.stars, (s) => s || 0)));
    } catch { /* See above. */ }
  }
}
