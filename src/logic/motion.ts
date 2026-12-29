import type { Leg, SlideRoundConfig } from '../config';

/** Where a ball is after `seconds`, 0 to 1 on the track. */
export function positionAt(legs: Leg[], seconds: number): number {
  let at = 0;
  let left = Math.max(0, seconds);
  for (const leg of legs) {
    if ('jump' in leg) {
      at = leg.jump;
      continue;
    }
    const duration = legSeconds(leg, at);
    if (left < duration) return 'wait' in leg ? at : at + Math.sign(leg.to - at) * covered(leg, duration, left);
    left -= duration;
    if ('to' in leg) at = leg.to;
  }
  return at;
}

/** Distance after `seconds` on a leg, with even acceleration if it has any. */
const covered = ({ speed, end = speed }: { speed: number; end?: number }, duration: number, seconds: number): number =>
  speed * seconds + ((end - speed) * seconds ** 2) / (2 * duration);

const legSeconds = (leg: Leg, from: number): number => ('wait' in leg ? leg.wait : 'to' in leg ? (2 * Math.abs(leg.to - from)) / (leg.speed + (leg.end ?? leg.speed)) : 0);

/** When each leg starts, and when the last one ends. */
export function timeline(legs: Leg[]): { starts: number[]; end: number } {
  let at = 0;
  let time = 0;
  const starts = legs.map((leg) => {
    const start = time;
    time += legSeconds(leg, at);
    if ('to' in leg) at = leg.to;
    else if ('jump' in leg) at = leg.jump;
    return start;
  });
  return { starts, end: time };
}

/** Moments when the ball turns round. The view makes it squash there. */
export function turns(legs: Leg[]): number[] {
  const { starts } = timeline(legs);
  const heading = (s: number) => Math.sign(positionAt(legs, s + 0.002) - positionAt(legs, s - 0.002));
  return starts.filter((s, i) => i > 0 && 'to' in legs[i] && 'to' in legs[i - 1] && heading(s - 0.01) * heading(s + 0.01) < 0);
}

/**
 * The same path with its corners rounded off, for drawing only. Averaging a straight line gives
 * that line back, so the picture is exact wherever the ball is judged.
 */
export function smoothAt(legs: Leg[], seconds: number): number {
  const here = positionAt(legs, seconds);
  let sum = 0;
  for (let i = -3; i <= 3; i++) {
    const p = positionAt(legs, seconds + i * 0.022);
    if (Math.abs(p - here) > 0.12) return here;
    sum += p;
  }
  return sum / 7;
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** How far red and green have traded places, 0 to 1. */
export function swapped({ swap }: SlideRoundConfig, seconds: number): number {
  return swap ? easeInOut(Math.min(1, Math.max(0, (seconds * 1000 - swap.at) / swap.ms))) : 0;
}

/** Where a green gate is at a given moment. */
export function gateAt(round: SlideRoundConfig, index: number, seconds: number): number {
  const { gates, decoy, sway } = round;
  let at = gates[index].at;
  if (decoy !== undefined) at += (decoy - at) * swapped(round, seconds);
  return sway ? at + sway.by * Math.sin((seconds * 1000 * 2 * Math.PI) / sway.ms) : at;
}

export function decoyAt(round: SlideRoundConfig, seconds: number): number {
  const { gates, decoy = 0 } = round;
  return decoy + (gates[0].at - decoy) * swapped(round, seconds);
}

export interface Crossing { seconds: number; speed: number }

/** Every moment the ball meets a gate, and how fast the two meet. Gates may move. */
export function crossings(round: SlideRoundConfig, index: number): Crossing[] {
  const step = 1 / 240;
  const { end } = timeline(round.legs);
  const gap = (s: number) => positionAt(round.legs, s) - gateAt(round, index, s);
  const found: Crossing[] = [];
  for (let s = step; s <= end; s += step) {
    const a = gap(s - step);
    const b = gap(s);
    // A jump through a portal passes the gate without touching it.
    if (a * b > 0 || a === b || Math.abs(b - a) > 0.05) continue;
    let low = s - step;
    let high = s;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (gap(mid) * a > 0) low = mid;
      else high = mid;
    }
    const last = found[found.length - 1];
    if (!last || high - last.seconds > step * 1.5) found.push({ seconds: high, speed: Math.abs(gap(high + 0.004) - gap(high - 0.004)) / 0.008 });
  }
  return found;
}

/** The taps a round asks for, in order. */
export function hitsOf(round: SlideRoundConfig): Crossing[] {
  return round.gates.map(({ pass = 1 }, i) => {
    const hit = crossings(round, i)[pass - 1];
    if (!hit) throw new Error(`The ball never meets the gate: ${round.title}`);
    return hit;
  });
}

/** Reflects a straight move inside 0..1, as if the ball bounced off both walls. */
export function bounce(start: number, velocity: number, seconds: number): number {
  const wrapped = (((start + velocity * seconds) % 2) + 2) % 2;
  return wrapped > 1 ? 2 - wrapped : wrapped;
}

/** Where the marble ends up under the cups. */
export const shuffle = (start: number, swaps: [number, number][]): number => swaps.reduce((at, [a, b]) => (at === a ? b : at === b ? a : at), start);
