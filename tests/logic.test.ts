import { describe, expect, it } from 'vitest';
import { CHAPTER, JUDGE, type RoundConfig } from '../src/config';
import { Spring } from '../src/core/spring';
import { assistFor, judge, rank, scoreRound, starsFor } from '../src/logic/judge';
import { AD_ROUNDS, CHAPTERS, LEVELS } from '../src/logic/levels';
import { bounce, crossings, decoyAt, gateAt, hitsOf, positionAt, shuffle, smoothAt, swapped, timeline, turns } from '../src/logic/motion';

const trip = [{ to: 0.5, speed: 0.5 }, { wait: 1 }, { to: 0.25, speed: 0.25 }, { jump: 0.8 }, { to: 1, speed: 0.2 }];

describe('motion', () => {
  it('walks through every kind of leg', () => {
    for (const [s, p] of [[-1, 0], [0.5, 0.25], [1.5, 0.5], [2.5, 0.375], [3.5, 0.9], [99, 1]]) expect(positionAt(trip, s)).toBeCloseTo(p);
    expect(timeline(trip).end).toBeCloseTo(4);
  });
  it('picks up speed evenly', () => {
    const legs = [{ to: 1, speed: 0.2, end: 0.8 }];
    expect(timeline(legs).end).toBeCloseTo(2);
    expect(positionAt(legs, 1)).toBeCloseTo(0.35);
    expect(positionAt(legs, 2)).toBeCloseTo(1);
  });
  it('knows where the ball turns round', () => {
    expect(turns([{ to: 1, speed: 1 }, { to: 0, speed: 1 }])).toEqual([1]);
    expect(turns([{ to: 0.4, speed: 1 }, { to: 1, speed: 2 }])).toEqual([]);
  });
  it('rounds corners, but leaves straight runs exact', () => {
    const legs = [{ to: 1, speed: 0.6 }, { to: 0, speed: 0.6 }];
    expect(smoothAt(legs, 0.8)).toBeCloseTo(positionAt(legs, 0.8), 6);
    expect(smoothAt(legs, 1 / 0.6)).toBeLessThan(0.99);
  });
  it('bounces off both walls', () => {
    expect(bounce(0.9, 1, 0.2)).toBeCloseTo(0.9);
    expect(bounce(0.1, -1, 0.3)).toBeCloseTo(0.2);
  });
  it('keeps track of the cup', () => {
    expect(shuffle(1, [[0, 1], [1, 2], [0, 2]])).toBe(2);
  });
  it('springs settle', () => {
    const spring = new Spring();
    spring.kick(8);
    for (let i = 0; i < 180; i++) spring.update(1 / 60);
    expect(Math.abs(spring.value)).toBeLessThan(0.001);
  });
});

describe('judge', () => {
  const window = { perfect: 40, good: 100 };
  it('treats early and late the same', () => {
    expect(judge(-39, window)).toBe('perfect');
    expect(judge(99, window)).toBe('good');
    expect(judge(-101, window)).toBe('miss');
  });
  it('gets kinder after a miss, but never hands out a perfect', () => {
    expect(judge(120, window, 1)).toBe('good');
    expect(judge(41, window, 2)).toBe('good');
    expect(assistFor(50)).toBe(assistFor(JUDGE.maxAssist));
  });
  it('scores, ranks and gives stars', () => {
    expect(scoreRound('perfect', 0)).toBe(100);
    expect(scoreRound('good', 1)).toBe(50);
    expect(rank(100)).not.toBe(rank(0));
    expect([starsFor('perfect', 0), starsFor('good', 0), starsFor('good', 9), starsFor('miss', 0)]).toEqual([3, 2, 1, 0]);
  });
});

/** The promises the game makes to the player, checked for every round it can show. */
function expectFair(round: RoundConfig): void {
  if (round.kind === 'cups') {
    for (const [a, b] of round.swaps) expect(a).not.toBe(b);
    expect(round.pace).toBeGreaterThan(280);
    return;
  }
  if (round.kind === 'spot') {
    const unseen = round.stopAt - round.blinkAt;
    expect(unseen).toBeGreaterThan(300);
    expect(unseen).toBeLessThan(1100);
    const end = (r: typeof round | NonNullable<typeof round.decoys>[number]) => (['x', 'y'] as const).map((k) => bounce(r.start[k], r.velocity[k], round.stopAt / 1000));
    const [x, y] = end(round);
    for (const decoy of round.decoys ?? []) {
      const [dx, dy] = end(decoy);
      expect(Math.hypot(dx - x, dy - y)).toBeGreaterThan(0.25);
    }
    return;
  }
  const hits = hitsOf(round);
  const end = timeline(round.legs).end * 1000;
  hits.forEach(({ seconds, speed }, i) => {
    const hit = seconds * 1000;
    const half = (JUDGE.slideMs.good / 1000) * speed * (round.size ?? 1);
    const gate = gateAt(round, i, seconds);
    expect(hit).toBeGreaterThan(700);
    // The whole hit window lies on the track, before the ball falls off.
    expect(end - hit).toBeGreaterThan(JUDGE.slideMs.good);
    if (i) expect(hit - hits[i - 1].seconds * 1000).toBeGreaterThan(JUDGE.slideMs.good * 3);
    if (round.blinkAt) expect(hit - round.blinkAt).toBeGreaterThan(JUDGE.slideMs.good * 2);
    if (round.tunnel) {
      const shift = round.tunnel.runs ? gate - round.gates[i].at : 0;
      expect(gate - half).toBeGreaterThan(round.tunnel.from + shift);
      expect(gate + half).toBeLessThan(round.tunnel.to + shift);
    }
    if (round.decoy !== undefined) expect(Math.abs(decoyAt(round, seconds) - gate)).toBeGreaterThan(half * 2);
    // Red and green are done trading before it matters.
    if (round.swap) expect(swapped(round, seconds - 0.3)).toBe(1);
    // Crossings that do not count are far enough away to be told apart.
    for (const c of crossings(round, i)) if (c.seconds !== seconds) expect(Math.abs(c.seconds - seconds) * 1000).toBeGreaterThan(JUDGE.slideMs.good * 2);
  });
  if (round.pad) {
    expect(round.legs[0]).toMatchObject({ to: round.pad.at });
    // The pad has to be seen in the light.
    if (round.blinkAt) expect(round.blinkAt).toBeGreaterThan(timeline(round.legs).starts[1] * 1000 + 150);
  }
  if (round.portals) expect(round.legs).toContainEqual({ jump: round.portals.out });
}

describe('levels', () => {
  it('fill whole chapters', () => expect(LEVELS.length).toBe(CHAPTERS.length * CHAPTER));
  it('never show the same trick twice', () => {
    expect(new Set(LEVELS.map((l) => l.title)).size).toBe(LEVELS.length);
    // Which features a level uses is its fingerprint. Cups and arenas differ by their numbers.
    const slides = LEVELS.filter((l) => l.kind === 'slide').map((l) => [...Object.keys(l).filter((k) => !['kind', 'title', 'legs', 'gates'].includes(k)), l.kind === 'slide' && l.legs.map((g) => Object.keys(g)[0]).join('') + (l.pad?.kind ?? '') + l.gates.length].join());
    expect(slides.length - new Set(slides).size).toBeLessThanOrEqual(0);
  });
  LEVELS.forEach((round, i) => it(`${i + 1} is fair: ${round.title}`, () => expectFair(round)));
  it('the ad is made of real levels', () => AD_ROUNDS.forEach((round) => expect(LEVELS).toContain(round)));
});
