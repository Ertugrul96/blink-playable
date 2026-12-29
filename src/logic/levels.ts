import { CHAPTER, LEVELS, type RoundConfig, type SlideRoundConfig, type SpotRoundConfig } from '../config';
import { bounce, timeAt } from './motion';

/** Small seeded generator, so level 37 is the same level 37 for everybody. */
function random(seed: number): () => number {
  let a = Math.imul(seed + 1, 0x9e3779b1);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Trick = 'plain' | 'tunnel' | 'dark' | 'boost' | 'slow' | 'spot' | 'bumper' | 'decoy' | 'sway' | 'twins';

/** Each chapter teaches one trick on its first level, then mixes it with what came before. */
const CHAPTERS: { name: string; tricks: Trick[][] }[] = [
  { name: 'Lights on', tricks: [['plain'], ['tunnel'], ['plain'], ['dark'], ['spot'], ['tunnel'], ['dark'], ['plain'], ['spot'], ['dark']] },
  { name: 'Fast lane', tricks: [['boost'], ['dark'], ['boost'], ['tunnel'], ['spot'], ['boost', 'dark'], ['tunnel'], ['boost', 'dark'], ['spot'], ['boost', 'tunnel']] },
  { name: 'There and back', tricks: [['bumper'], ['dark'], ['bumper'], ['boost', 'dark'], ['spot'], ['bumper', 'tunnel'], ['tunnel'], ['bumper', 'dark'], ['spot'], ['bumper', 'dark']] },
  { name: 'Red means no', tricks: [['decoy'], ['decoy'], ['bumper', 'dark'], ['decoy', 'dark'], ['spot'], ['decoy', 'boost'], ['tunnel'], ['decoy', 'bumper'], ['spot'], ['decoy', 'bumper', 'dark']] },
  { name: 'Double vision', tricks: [['twins'], ['dark'], ['decoy', 'dark'], ['bumper', 'tunnel'], ['twins'], ['boost', 'dark'], ['decoy', 'bumper'], ['twins'], ['bumper', 'dark'], ['twins']] },
  { name: 'Slow down', tricks: [['slow'], ['slow', 'dark'], ['twins'], ['slow', 'tunnel'], ['decoy', 'dark'], ['slow', 'dark'], ['spot'], ['bumper', 'dark'], ['slow', 'decoy'], ['twins']] },
  { name: 'Moving target', tricks: [['sway'], ['sway'], ['twins'], ['sway', 'bumper'], ['slow', 'dark'], ['sway', 'decoy'], ['spot'], ['sway', 'boost'], ['bumper', 'dark'], ['sway', 'bumper']] },
  { name: 'Night shift', tricks: [['dark'], ['twins'], ['decoy', 'dark'], ['boost', 'dark'], ['spot'], ['bumper', 'dark'], ['slow', 'dark'], ['twins'], ['decoy', 'bumper', 'dark'], ['spot']] },
  { name: 'Trust nobody', tricks: [['sway', 'decoy'], ['boost', 'tunnel'], ['twins'], ['decoy', 'slow', 'dark'], ['sway', 'bumper'], ['twins'], ['decoy', 'boost', 'dark'], ['bumper', 'tunnel'], ['sway', 'boost'], ['decoy', 'bumper', 'dark']] },
  { name: 'Eyes like an owl', tricks: [['boost', 'dark'], ['twins'], ['sway', 'decoy', 'bumper'], ['slow', 'dark'], ['spot'], ['decoy', 'boost', 'dark'], ['twins'], ['bumper', 'tunnel'], ['decoy', 'slow', 'dark'], ['decoy', 'bumper', 'dark']] },
];

const TITLES: Record<Trick, string[]> = {
  plain: ['Tap on the green', 'Nice and easy', 'A bit faster'],
  tunnel: ['Through the tunnel', 'Count in your head', 'Under the green flag'],
  dark: ['Oops. Lights out', 'Sorry, I blinked', 'Keep rolling it in your mind'],
  boost: ['Careful. It speeds up', 'Hold on tight', 'Red pad, fast ball'],
  slow: ['The purple pad slows it', 'Easy now', 'No rush'],
  spot: ['Watch the ball', 'Do not lose it', 'Eyes open'],
  bumper: ['Tap on the way back', 'Wait for the return', 'There and back'],
  decoy: ['Only the green counts', 'Red is a trap', 'Do not fall for red'],
  sway: ['The gate is moving', 'Meet it halfway', 'It will not wait'],
  twins: ['Follow the red one', 'Forget the blue one', 'Red. Not blue'],
};
/** With several tricks at once, the title warns about the one that hurts most. */
const LOUDEST: Trick[] = ['bumper', 'decoy', 'sway', 'slow', 'boost', 'twins', 'spot', 'dark', 'tunnel', 'plain'];

export const chapterOf = (level: number): number => Math.floor(level / CHAPTER);
export const chapterName = (chapter: number): string => CHAPTERS[chapter].name;

/** Builds level `index` (0 based). Pure: same index, same level. */
export function createLevel(index: number): RoundConfig {
  const next = random(index * 7919);
  const between = (min: number, max: number) => min + (max - min) * next();
  const chapter = chapterOf(index);
  const tricks = CHAPTERS[chapter].tricks[index % CHAPTER];
  const has = (trick: Trick) => tricks.includes(trick);
  const lead = LOUDEST.find(has)!;
  // The first level of a chapter explains its trick, so it always gets the plainest title.
  const title = index % CHAPTER === 0 ? TITLES[lead][0] : TITLES[lead][(index + chapter) % 3];
  // Difficulty climbs over the game and dips a little whenever a new chapter starts.
  const heat = Math.min(1, index / LEVELS + ((index % CHAPTER) / CHAPTER) * 0.14);

  if (has('spot') || has('twins')) return spot(title, heat, has('twins'), next, between);

  const speed = 0.46 + heat * 0.26 + between(-0.02, 0.02);
  const bumper = has('bumper');
  const end = bumper ? 2 : 1;
  const round: SlideRoundConfig = { kind: 'slide', title, target: bumper ? between(0.3, 0.48) : between(0.64, 0.8), segments: [{ to: end, speed }] };

  if (has('boost') || has('slow')) {
    const at = 0.36;
    const boost = has('boost');
    round.pad = { at, kind: boost ? 'boost' : 'slow' };
    round.segments = [{ to: at, speed: boost ? speed * 0.68 : speed * 1.05 }, { to: end, speed: boost ? speed * 1.18 : speed * 0.62 }];
    round.target = between(0.74, 0.84);
  }
  if (bumper) {
    round.bumper = true;
    round.segments = [{ to: 2, speed: speed * 1.12 }];
  }
  if (has('tunnel')) {
    // The house has to hide the gate and stay clear of the pad and the track ends.
    const from = round.pad ? 0.5 : bumper ? 0.16 : 0.34;
    round.tunnel = { from, to: from + (round.pad ? 0.4 : 0.5) };
    round.target = bumper ? between(0.34, 0.46) : between(from + 0.2, from + 0.3);
  }
  // Next to a pad there is only room for the trap in front of it.
  if (has('decoy')) round.decoy = round.pad ? 0.16 : bumper ? round.target + between(0.31, 0.36) : round.target - between(0.33, 0.37);
  if (has('sway')) {
    round.sway = { by: 0.06 + heat * 0.03, ms: 2600 - heat * 500 };
    round.target = bumper ? 0.4 : 0.72;
    if (round.decoy !== undefined) round.decoy = bumper ? 0.8 : 0.32;
  }
  if (has('dark')) {
    const hit = timeAt(round.segments, bumper ? 2 - round.target : round.target) * 1000;
    // The later the level, the longer the ball rolls unseen.
    const unseen = hit * (0.42 + heat * 0.2);
    const seen = round.pad ? timeAt(round.segments, round.pad.at) * 1000 + 240 : 420;
    round.blinkAt = Math.round(Math.max(seen, hit - unseen));
  }
  return round;
}

function spot(title: string, heat: number, twins: boolean, next: () => number, between: (a: number, b: number) => number): SpotRoundConfig {
  const pace = 0.66 + heat * 0.4;
  const sign = () => (next() < 0.5 ? -1 : 1);
  const blinkAt = Math.round(between(1300, 1700));
  const round: SpotRoundConfig = {
    kind: 'spot', title, blinkAt,
    stopAt: Math.round(blinkAt + 520 + heat * 420),
    start: { x: between(0.1, 0.9), y: between(0.1, 0.9) },
    velocity: { x: sign() * pace, y: sign() * pace * between(0.75, 0.95) },
  };
  if (!twins) return round;
  // The two marbles must not end up on top of each other, so roll again until they do not.
  for (;;) {
    const decoy = { start: { x: next(), y: next() }, velocity: { x: sign() * pace * between(0.8, 1), y: sign() * pace * between(0.7, 0.95) } };
    const gap = (['x', 'y'] as const).map((k) => bounce(round.start[k], round.velocity[k], round.stopAt / 1000) - bounce(decoy.start[k], decoy.velocity[k], round.stopAt / 1000));
    if (Math.hypot(...gap) > 0.4) return { ...round, decoy };
  }
}
