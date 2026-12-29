import type { Segment, SlideRoundConfig } from '../config';

/** Distance travelled after `seconds`, for a ball that changes speed per segment. */
export function distanceAt(segments: Segment[], seconds: number): number {
  let from = 0;
  let left = Math.max(0, seconds);
  for (const { to, speed } of segments) {
    const duration = (to - from) / speed;
    if (left <= duration) return from + left * speed;
    left -= duration;
    from = to;
  }
  return from;
}

/** Inverse of `distanceAt`: seconds needed to travel `distance`. */
export function timeAt(segments: Segment[], distance: number): number {
  let from = 0;
  let time = 0;
  for (const { to, speed } of segments) {
    if (distance <= to) return time + (distance - from) / speed;
    time += (to - from) / speed;
    from = to;
  }
  return time;
}

/** Folds a distance back onto the track: past the bumper the ball returns. */
export const fold = (distance: number): number => (distance > 1 ? 2 - distance : distance);

/** Reflects a straight move inside 0..1, as if the ball bounced off both walls. */
export function bounce(start: number, velocity: number, seconds: number): number {
  const wrapped = (((start + velocity * seconds) % 2) + 2) % 2;
  return wrapped > 1 ? 2 - wrapped : wrapped;
}

/** Where the gate is at a given moment. */
export function gateAt({ target, sway }: SlideRoundConfig, seconds: number): number {
  return sway ? target + sway.by * Math.sin((seconds * 1000 * 2 * Math.PI) / sway.ms) : target;
}

/** Where the ball is on the track, 0 to 1. */
export function ballAt(round: SlideRoundConfig, seconds: number): number {
  return fold(distanceAt(round.segments, seconds));
}

/**
 * The moment the ball crosses the gate, and how fast the two meet.
 * The gate may move, so the crossing is bracketed first and then halved down to it.
 */
export function crossing(round: SlideRoundConfig): { seconds: number; speed: number } {
  const start = round.bumper ? timeAt(round.segments, 1) : 0;
  const side = (s: number) => (ballAt(round, s) - gateAt(round, s)) * (round.bumper ? -1 : 1);
  let low = start;
  let high = start;
  while (side(high) < 0) {
    low = high;
    high += 0.01;
    if (high > 60) throw new Error(`The ball never meets the gate: ${round.title}`);
  }
  for (let i = 0; i < 30; i++) {
    const mid = (low + high) / 2;
    if (side(mid) < 0) low = mid;
    else high = mid;
  }
  return { seconds: high, speed: Math.abs(side(high + 0.005) - side(high - 0.005)) / 0.01 };
}
