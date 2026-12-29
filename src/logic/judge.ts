import { JUDGE } from '../config';

export type Verdict = 'perfect' | 'good' | 'miss';

/** `error` and `window` share a unit: milliseconds or pixels. */
export function judge(error: number, window: { perfect: number; good: number }, misses = 0): Verdict {
  const size = Math.abs(error);
  const assist = 1 + misses * JUDGE.assistPerMiss;
  if (size <= window.perfect) return 'perfect';
  return size <= window.good * assist ? 'good' : 'miss';
}

/** 0 to 100. A round is worth less the later it is solved. */
export function scoreRound(verdict: Verdict, misses: number): number {
  const base = { perfect: 100, good: 70, miss: 0 }[verdict];
  return Math.max(0, base - misses * 20);
}

export function rank(average: number): string {
  if (average >= 90) return 'Eyes like an owl';
  if (average >= 70) return 'Sharp in the dark';
  if (average >= 45) return 'Half awake';
  return 'You blinked';
}
