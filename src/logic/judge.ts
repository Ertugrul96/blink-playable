import { JUDGE } from '../config';

export type Verdict = 'perfect' | 'good' | 'miss';

/** Every miss makes the next try a little easier. */
export const assistFor = (misses: number): number => 1 + Math.min(misses, JUDGE.maxAssist) * JUDGE.assistPerMiss;

/** `error` and `window` share a unit: milliseconds or pixels. */
export function judge(error: number, window: { perfect: number; good: number }, misses = 0): Verdict {
  const size = Math.abs(error);
  const assist = assistFor(misses);
  if (size <= window.perfect) return 'perfect';
  return size <= window.good * assist ? 'good' : 'miss';
}

/** 0 to 100. A round is worth less the later it is solved. */
export function scoreRound(verdict: Verdict, misses: number): number {
  const base = { perfect: 100, good: 70, miss: 0 }[verdict];
  return Math.max(0, base - misses * 20);
}

/** Three stars take a perfect first try. Solving a level at all is worth one. */
export function starsFor(verdict: Verdict, misses: number): number {
  if (verdict === 'miss') return 0;
  return Math.max(1, (verdict === 'perfect' ? 3 : 2) - misses);
}

export function rank(average: number): string {
  if (average >= 90) return 'Eyes like an owl';
  if (average >= 70) return 'Sharp in the dark';
  if (average >= 45) return 'Half awake';
  return 'You blinked';
}
