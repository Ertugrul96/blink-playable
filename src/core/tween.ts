import type { Ticker } from 'pixi.js';

export const ease = {
  linear: (t: number) => t,
  out: (t: number) => 1 - (1 - t) ** 3,
  inOut: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  back: (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
};

interface Job { elapsed: number; ms: number; step: (t: number) => void; ease: (t: number) => number; done: () => void }

/** A tiny promise-based tween runner. It follows the game ticker, so pausing the game pauses it too. */
export class Tweens {
  private jobs = new Set<Job>();
  /** Freezes everything, for example while the level map is open. */
  paused = false;

  constructor(ticker: Ticker) {
    ticker.add(({ deltaMS }) => {
      if (this.paused) return;
      for (const job of [...this.jobs]) {
        job.elapsed += deltaMS;
        const t = Math.min(1, job.elapsed / job.ms);
        job.step(job.ease(t));
        if (t === 1) {
          this.jobs.delete(job);
          job.done();
        }
      }
    });
  }

  run(ms: number, step: (t: number) => void, curve = ease.out): Promise<void> {
    return new Promise((done) => this.jobs.add({ elapsed: 0, ms, step, ease: curve, done }));
  }

  wait(ms: number): Promise<void> {
    return this.run(ms, () => {}, ease.linear);
  }

  /** Drops all running work. Promises that wait for it never settle, which ends their flow. */
  clear(): void {
    this.jobs.clear();
  }
}
