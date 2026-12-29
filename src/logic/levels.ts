import { CHAPTER, type Leg, type RoundConfig } from '../config';

/** A run that picks up speed, cut into short legs. */
const downhill = (from: number, to: number): Leg[] => Array.from({ length: 10 }, (_, i) => ({ to: (i + 1) / 10, speed: from + ((to - from) * i) / 9 }));
const back = (speed: number): Leg[] => [{ to: 1, speed }, { to: 0, speed }];

/** Thirty levels, thirty tricks. No trick is used twice as the main idea. */
export const LEVELS: RoundConfig[] = [
  // Lights on
  { kind: 'slide', title: 'Tap on the green', legs: [{ to: 1, speed: 0.5 }], gates: [{ at: 0.66 }] },
  { kind: 'slide', title: 'Through the house', legs: [{ to: 1, speed: 0.5 }], gates: [{ at: 0.6 }], tunnel: { from: 0.34, to: 0.84 } },
  { kind: 'slide', title: 'Oops. Lights out', legs: [{ to: 1, speed: 0.48 }], gates: [{ at: 0.74 }], blinkAt: 650 },
  { kind: 'spot', title: 'Watch the ball', blinkAt: 1500, stopAt: 2100, start: { x: 0.12, y: 0.2 }, velocity: { x: 0.74, y: 0.62 } },
  { kind: 'slide', title: 'Red pad, fast ball', legs: [{ to: 0.4, speed: 0.36 }, { to: 1, speed: 0.72 }], gates: [{ at: 0.8 }], pad: { at: 0.4, kind: 'boost' } },
  { kind: 'cups', title: 'Which cup?', start: 1, swaps: [[0, 1], [1, 2], [0, 2]], pace: 640 },
  { kind: 'slide', title: 'Tap on the way back', legs: back(0.62), gates: [{ at: 0.42, pass: 2 }], bumper: true },
  { kind: 'slide', title: 'Red is a trap', legs: [{ to: 1, speed: 0.54 }], gates: [{ at: 0.76 }], decoy: 0.4 },
  { kind: 'spot', title: 'Follow the red one', blinkAt: 1500, stopAt: 2150, start: { x: 0.85, y: 0.3 }, velocity: { x: -0.7, y: 0.66 }, decoys: [{ start: { x: 0.15, y: 0.75 }, velocity: { x: 0.62, y: -0.6 } }] },
  { kind: 'slide', title: 'It bounces', legs: [{ to: 1, speed: 0.46 }], gates: [{ at: 0.75 }], hop: { height: 150, length: 0.25 } },
  // Something is off
  { kind: 'slide', title: 'Wait. Why did it stop?', legs: [{ to: 0.42, speed: 0.6 }, { wait: 0.85 }, { to: 1, speed: 0.6 }], gates: [{ at: 0.7 }] },
  { kind: 'slide', title: 'In here, out there', legs: [{ to: 0.62, speed: 0.55 }, { jump: 0.12 }, { to: 1, speed: 0.55 }], gates: [{ at: 0.36, pass: 2 }], portals: { in: 0.62, out: 0.12 } },
  { kind: 'slide', title: 'Purple means slow', legs: [{ to: 0.36, speed: 0.62 }, { to: 1, speed: 0.36 }], gates: [{ at: 0.72 }], pad: { at: 0.36, kind: 'slow' }, blinkAt: 900 },
  { kind: 'slide', title: 'Two gates, two taps', legs: [{ to: 1, speed: 0.48 }], gates: [{ at: 0.42 }, { at: 0.8 }] },
  { kind: 'slide', title: 'Wrong way round', legs: [{ to: 1, speed: 0.6 }], gates: [{ at: 0.72 }], mirror: true, blinkAt: 640 },
  { kind: 'cups', title: 'Faster hands', start: 0, swaps: [[0, 2], [1, 2], [0, 1], [1, 2], [0, 2]], pace: 430 },
  { kind: 'slide', title: 'The gate is moving', legs: [{ to: 1, speed: 0.48 }], gates: [{ at: 0.7 }], sway: { by: 0.12, ms: 2100 } },
  { kind: 'slide', title: 'Only its shadow', legs: [{ to: 1, speed: 0.5 }], gates: [{ at: 0.72 }], ghost: true },
  { kind: 'slide', title: 'Somebody fix that lamp', legs: back(0.6), gates: [{ at: 0.5, pass: 2 }], bumper: true, flicker: { on: 260, off: 330 } },
  { kind: 'slide', title: 'It is all downhill', legs: downhill(0.2, 1.05), gates: [{ at: 0.82 }], tilt: 7 },
  // Trust nobody
  { kind: 'slide', title: 'Look again', legs: [{ to: 1, speed: 0.4 }], gates: [{ at: 0.44 }], decoy: 0.84, swap: { at: 420, ms: 520 } },
  { kind: 'slide', title: 'Blue is just faster', legs: [{ to: 1, speed: 0.42 }], gates: [{ at: 0.74 }], rival: [{ to: 1, speed: 0.62 }], tunnel: { from: 0.42, to: 0.92 } },
  { kind: 'slide', title: 'It changed its mind', legs: [{ to: 0.66, speed: 0.62 }, { to: 0.3, speed: 0.62 }, { to: 1, speed: 0.62 }], gates: [{ at: 0.5, pass: 3 }] },
  { kind: 'spot', title: 'One red, two blues', blinkAt: 1600, stopAt: 2300, start: { x: 0.5, y: 0.15 }, velocity: { x: 0.8, y: 0.72 }, decoys: [{ start: { x: 0.12, y: 0.8 }, velocity: { x: 0.76, y: -0.6 } }, { start: { x: 0.9, y: 0.6 }, velocity: { x: -0.66, y: 0.74 } }] },
  { kind: 'slide', title: 'Tiny ball, tiny gate', legs: [{ to: 1, speed: 0.5 }], gates: [{ at: 0.7 }], size: 0.5 },
  { kind: 'slide', title: 'The house runs too', legs: [{ to: 1, speed: 0.5 }], gates: [{ at: 0.62 }], sway: { by: 0.08, ms: 1700 }, tunnel: { from: 0.4, to: 0.84, runs: true } },
  { kind: 'slide', title: 'Portal, but dark', legs: [{ to: 0.4, speed: 0.5 }, { jump: 0.6 }, { to: 1, speed: 0.5 }], gates: [{ at: 0.84 }], portals: { in: 0.4, out: 0.6 }, blinkAt: 420 },
  { kind: 'slide', title: 'Boing. In the dark', legs: back(0.74), gates: [{ at: 0.4, pass: 2 }], bumper: true, hop: { height: 120, length: 0.25 }, blinkAt: 1150 },
  { kind: 'cups', title: 'You will hate this', start: 2, swaps: [[1, 2], [0, 1], [0, 2], [1, 2], [0, 1], [0, 2], [1, 2]], pace: 330 },
  { kind: 'slide', title: 'Good luck', legs: back(0.66), gates: [{ at: 0.4, pass: 2 }], decoy: 0.74, swap: { at: 500, ms: 480 }, bumper: true, blinkAt: 1300 },
];

export const CHAPTERS = ['Lights on', 'Something is off', 'Trust nobody'];
export const chapterOf = (level: number): number => Math.floor(level / CHAPTER);

/** The short cut that ships as an ad: about 30 seconds, one laugh per round. */
export const AD_ROUNDS: RoundConfig[] = [0, 1, 2, 5, 27].map((i) => LEVELS[i]);
