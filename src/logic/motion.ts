import type { Segment } from '../config';

/** Position on the track (0 to 1) after `seconds`, for a ball that changes speed per segment. */
export function positionAt(segments: Segment[], seconds: number): number {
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

/** Inverse of `positionAt`: seconds needed to reach `position`. */
export function timeAt(segments: Segment[], position: number): number {
  let from = 0;
  let time = 0;
  for (const { to, speed } of segments) {
    if (position <= to) return time + (position - from) / speed;
    time += (to - from) / speed;
    from = to;
  }
  return time;
}

/** Reflects a straight move inside 0..1, as if the ball bounced off both walls. */
export function bounce(start: number, velocity: number, seconds: number): number {
  const wrapped = (((start + velocity * seconds) % 2) + 2) % 2;
  return wrapped > 1 ? 2 - wrapped : wrapped;
}
