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
 * What a ball does, step by step. Positions are fractions of the track and speeds are tracks per second.
 * `to` may lie behind the ball, so turning round needs no special case.
 */
export type Leg = { to: number; speed: number; /** Speed at the end of the leg. The ball picks up evenly. */ end?: number } | { wait: number } | { jump: number };

interface RoundBase {
  title: string;
  /** Milliseconds between launch and the blink. Omit to keep the light on. */
  blinkAt?: number;
}

export interface SlideRoundConfig extends RoundBase {
  kind: 'slide';
  legs: Leg[];
  /** Green gates, in the order they have to be tapped. `pass` is the crossing that counts: 2 means on the way back. */
  gates: { at: number; pass?: number }[];
  /** A red gate that does not count. */
  decoy?: number;
  /** Red and green trade places. Times in ms after launch. */
  swap?: { at: number; ms: number };
  /** The gate slides back and forth: how far, in track lengths, and how long one swing takes. */
  sway?: { by: number; ms: number };
  tunnel?: { from: number; to: number; runs?: boolean };
  /** Pads are drawn where the speed changes, always before the dark part. */
  pad?: { at: number; kind: 'boost' | 'slow' };
  /** A cushion at the end of the track. */
  bumper?: boolean;
  portals?: { in: number; out: number };
  /** The light keeps failing. Times in ms. */
  flicker?: { on: number; off: number };
  /** The ball bounces along. `length` is one bounce in track lengths. */
  hop?: { height: number; length: number };
  /** Only the shadow of the ball can be seen. */
  ghost?: boolean;
  /** A blue marble on the same track. */
  rival?: Leg[];
  /** The ball comes from the right. */
  mirror?: boolean;
  /** Leans the track, in degrees. */
  tilt?: number;
  /** Size of the ball, and with it of the hit window. */
  size?: number;
}

interface Roll {
  start: { x: number; y: number };
  /** Arena sizes per second. */
  velocity: { x: number; y: number };
}

export interface SpotRoundConfig extends RoundBase, Roll {
  kind: 'spot';
  blinkAt: number;
  /** When the ball stops, in ms after launch. */
  stopAt: number;
  /** Blue marbles that only want attention. */
  decoys?: Roll[];
}

export interface CupsRoundConfig extends RoundBase {
  kind: 'cups';
  start: number;
  /** Pairs of places, 0 to 2, that trade cups. */
  swaps: [number, number][];
  /** Milliseconds per swap. */
  pace: number;
}

export type RoundConfig = SlideRoundConfig | SpotRoundConfig | CupsRoundConfig;

export const CHAPTER = 10;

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
