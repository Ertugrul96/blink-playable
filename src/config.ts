/** Everything a designer may want to tune lives here. */

export const PALETTE = {
  room: 0xffc62b,
  floor: 0xf2a90f,
  ink: 0x1b1420,
  ball: 0xf0432a,
  strip: 0x0f8f7a,
  cream: 0xfff6dc,
} as const;

export const CTA_URL = 'https://github.com/Ertugrul96/blink-playable';

/** A stretch of track, as fractions of its length. Speed is in track lengths per second. */
export interface Segment { to: number; speed: number }

interface RoundBase {
  title: string;
  /** Milliseconds between launch and the blink. Omit to keep the light on. */
  blinkAt?: number;
}

export interface SlideRoundConfig extends RoundBase {
  kind: 'slide';
  target: number;
  segments: Segment[];
  tunnel?: { from: number; to: number };
  /** Where the speed pad is drawn. It sits before the dark part, so the trick stays fair. */
  boostAt?: number;
}

export interface SpotRoundConfig extends RoundBase {
  kind: 'spot';
  blinkAt: number;
  /** When the ball stops, in ms after launch. */
  stopAt: number;
  start: { x: number; y: number };
  /** Arena sizes per second. */
  velocity: { x: number; y: number };
}

export type RoundConfig = SlideRoundConfig | SpotRoundConfig;

export const ROUNDS: RoundConfig[] = [
  { kind: 'slide', title: 'Tap on the green', target: 0.66, segments: [{ to: 1, speed: 0.55 }] },
  { kind: 'slide', title: 'Now through a tunnel', target: 0.62, tunnel: { from: 0.34, to: 0.84 }, segments: [{ to: 1, speed: 0.5 }] },
  { kind: 'slide', title: 'Oops. Lights out', target: 0.74, blinkAt: 620, segments: [{ to: 1, speed: 0.48 }] },
  { kind: 'spot', title: 'Watch the ball', blinkAt: 1500, stopAt: 2150, start: { x: 0.12, y: 0.2 }, velocity: { x: 0.74, y: 0.62 } },
  { kind: 'slide', title: 'Careful. It speeds up', target: 0.82, blinkAt: 1420, boostAt: 0.4, segments: [{ to: 0.4, speed: 0.34 }, { to: 1, speed: 0.62 }] },
];

/** Hit windows. Slide rounds are judged in time, the spot round in distance. */
export const JUDGE = {
  slideMs: { perfect: 45, good: 130 },
  spotPx: { perfect: 34, good: 92 },
  /** Each miss widens the window, so nobody gets stuck in an ad. */
  assistPerMiss: 0.45,
  maxMisses: 2,
};
