import { describe, expect, it } from 'vitest';
import { AD_ROUNDS, JUDGE, LEVELS, type RoundConfig } from '../src/config';
import { assistFor, judge, rank, scoreRound, starsFor } from '../src/logic/judge';
import { createLevel } from '../src/logic/levels';
import { ballAt, bounce, crossing, distanceAt, fold, gateAt, timeAt } from '../src/logic/motion';

const boosted = [{ to: 0.4, speed: 0.4 }, { to: 1, speed: 0.6 }];

describe('motion', () => {
  it('changes speed at the segment border', () => {
    expect(distanceAt(boosted, 1)).toBeCloseTo(0.4);
    expect(distanceAt(boosted, 1.5)).toBeCloseTo(0.7);
  });
  it('stays on the track', () => {
    expect(distanceAt(boosted, -1)).toBe(0);
    expect(distanceAt(boosted, 99)).toBe(1);
  });
  it('timeAt is the inverse of distanceAt', () => {
    for (const p of [0, 0.2, 0.4, 0.75, 1]) expect(distanceAt(boosted, timeAt(boosted, p))).toBeCloseTo(p);
  });
  it('bounces off both walls', () => {
    expect(bounce(0.9, 1, 0.2)).toBeCloseTo(0.9);
    expect(bounce(0.1, -1, 0.3)).toBeCloseTo(0.2);
  });
  it('comes back after the bumper, and only the way back counts', () => {
    expect(fold(1.3)).toBeCloseTo(0.7);
    const { seconds } = crossing({ kind: 'slide', title: '', target: 0.4, bumper: true, segments: [{ to: 2, speed: 0.5 }] });
    expect(seconds).toBeCloseTo(3.2);
  });
  it('finds a moving gate', () => {
    const round = { kind: 'slide' as const, title: '', target: 0.7, sway: { by: 0.08, ms: 2400 }, segments: [{ to: 1, speed: 0.5 }] };
    const { seconds } = crossing(round);
    expect(ballAt(round, seconds)).toBeCloseTo(gateAt(round, seconds), 4);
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
  if (round.kind === 'spot') {
    expect(round.stopAt - round.blinkAt).toBeGreaterThan(300);
    expect(round.stopAt - round.blinkAt).toBeLessThan(1100);
    if (round.decoy) {
      const s = round.stopAt / 1000;
      const gap = Math.hypot(...(['x', 'y'] as const).map((k) => bounce(round.start[k], round.velocity[k], s) - bounce(round.decoy!.start[k], round.decoy!.velocity[k], s)));
      expect(gap).toBeGreaterThan(0.2);
    }
    return;
  }
  const { seconds, speed } = crossing(round);
  const hit = seconds * 1000;
  const gate = gateAt(round, seconds);
  expect(hit).toBeGreaterThan(850);
  // The whole hit window lies on the track, before the ball falls off.
  const end = timeAt(round.segments, round.bumper ? 2 : 1) * 1000;
  expect(end - hit).toBeGreaterThan(JUDGE.slideMs.good);
  if (round.blinkAt) {
    expect(hit - round.blinkAt).toBeGreaterThan(JUDGE.slideMs.good * 2);
    // The pad has to be seen in the light.
    if (round.pad) expect(round.blinkAt).toBeGreaterThan(timeAt(round.segments, round.pad.at) * 1000 + 150);
  }
  if (round.pad) expect(round.segments[0].to).toBe(round.pad.at);
  if (round.tunnel) {
    const half = (JUDGE.slideMs.good / 1000) * speed;
    expect(gate - half).toBeGreaterThan(round.tunnel.from);
    expect(gate + half).toBeLessThan(round.tunnel.to);
    expect(round.tunnel.to).toBeLessThanOrEqual(0.92);
    if (round.pad) expect(round.pad.at).toBeLessThan(round.tunnel.from);
  }
  if (round.decoy !== undefined) {
    // A gap between red and green, wherever the green gate swings.
    const nearest = Math.abs(round.target - round.decoy) - (round.sway?.by ?? 0);
    expect(nearest).toBeGreaterThan((JUDGE.slideMs.good / 1000) * speed * 2);
    expect(round.decoy).toBeGreaterThan(0.1);
    expect(round.decoy).toBeLessThan(0.92);
  }
}

describe('rounds are fair', () => {
  AD_ROUNDS.forEach((round) => it(`ad: ${round.title}`, () => expectFair(round)));
  for (let i = 0; i < LEVELS; i++) it(`level ${i + 1}`, () => expectFair(createLevel(i)));
  it('levels are the same every time and never repeat', () => {
    const all = Array.from({ length: LEVELS }, (_, i) => JSON.stringify(createLevel(i)));
    expect(all).toEqual(Array.from({ length: LEVELS }, (_, i) => JSON.stringify(createLevel(i))));
    expect(new Set(all).size).toBe(LEVELS);
  });
});
