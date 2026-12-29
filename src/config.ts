/** Everything a designer may want to tune lives here. */

export const PALETTE = {
  room: 0xffc62b,
  ink: 0x1b1420,
  ball: 0xf0432a,
  strip: 0x2fd3a5,
  cream: 0xfff6dc,
} as const;

export const CTA_URL = 'https://github.com/Ertugrul96/blink-playable';

/**
 * A stretch of the ball's path. Distances are track lengths, so 1 is the far end.
 * On a round with a bumper the path goes on to 2, which is back at the start.
 */
export interface Segment { to: number; speed: number }

interface RoundBase {
  title: string;
  /** Milliseconds between launch and the blink. Omit to keep the light on. */
  blinkAt?: number;
}

export interface SlideRoundConfig extends RoundBase {
  kind: 'slide';
  /** Where the gate stands, 0 to 1. */
  target: number;
  segments: Segment[];
  /** A bumper at the far end sends the ball back, and only the return trip counts. */
  bumper?: boolean;
  tunnel?: { from: number; to: number };
  /** Speed pads are drawn where the speed changes, always before the dark part. */
  pad?: { at: number; kind: 'boost' | 'slow' };
  /** A red gate that does not count. */
  decoy?: number;
  /** The gate slides back and forth: how far, in track lengths, and how long one swing takes. */
  sway?: { by: number; ms: number };
}

export interface SpotRoundConfig extends RoundBase {
  kind: 'spot';
  blinkAt: number;
  /** When the ball stops, in ms after launch. */
  stopAt: number;
  start: { x: number; y: number };
  /** Arena sizes per second. */
  velocity: { x: number; y: number };
  /** A blue marble that only wants attention. */
  decoy?: { start: { x: number; y: number }; velocity: { x: number; y: number } };
}

export type RoundConfig = SlideRoundConfig | SpotRoundConfig;

export const LEVELS = 100;
export const CHAPTER = 10;

/** The short cut that ships as an ad: one round per trick, about 30 seconds. */
export const AD_ROUNDS: RoundConfig[] = [
  { kind: 'slide', title: 'Tap on the green', target: 0.66, segments: [{ to: 1, speed: 0.55 }] },
  { kind: 'slide', title: 'Now through a tunnel', target: 0.6, tunnel: { from: 0.34, to: 0.84 }, segments: [{ to: 1, speed: 0.5 }] },
  { kind: 'slide', title: 'Oops. Lights out', target: 0.74, blinkAt: 620, segments: [{ to: 1, speed: 0.48 }] },
  { kind: 'spot', title: 'Watch the ball', blinkAt: 1500, stopAt: 2150, start: { x: 0.12, y: 0.2 }, velocity: { x: 0.74, y: 0.62 } },
  { kind: 'slide', title: 'Careful. It speeds up', target: 0.82, blinkAt: 1420, pad: { at: 0.4, kind: 'boost' }, segments: [{ to: 0.4, speed: 0.34 }, { to: 1, speed: 0.62 }] },
];

/** Hit windows. Slide rounds are judged in time, the spot round in distance. */
export const JUDGE = {
  slideMs: { perfect: 45, good: 130 },
  spotPx: { perfect: 34, good: 92 },
  /** Each miss widens the window, so nobody gets stuck. */
  assistPerMiss: 0.45,
  maxAssist: 3,
  /** The ad cut never holds anyone back: it moves on after this many misses. */
  maxAdMisses: 2,
};
