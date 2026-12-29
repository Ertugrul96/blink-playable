import { describe, expect, it } from 'vitest';
import { JUDGE, ROUNDS } from '../src/config';
import { judge, rank, scoreRound } from '../src/logic/judge';
import { bounce, positionAt, timeAt } from '../src/logic/motion';

const boosted = [{ to: 0.4, speed: 0.4 }, { to: 1, speed: 0.6 }];

describe('motion', () => {
  it('changes speed at the segment border', () => {
    expect(positionAt(boosted, 1)).toBeCloseTo(0.4);
    expect(positionAt(boosted, 1.5)).toBeCloseTo(0.7);
  });
  it('stays on the track', () => {
    expect(positionAt(boosted, -1)).toBe(0);
    expect(positionAt(boosted, 99)).toBe(1);
  });
  it('timeAt is the inverse of positionAt', () => {
    for (const p of [0, 0.2, 0.4, 0.75, 1]) expect(positionAt(boosted, timeAt(boosted, p))).toBeCloseTo(p);
  });
  it('bounces off both walls', () => {
    expect(bounce(0.9, 1, 0.2)).toBeCloseTo(0.9);
    expect(bounce(0.1, -1, 0.3)).toBeCloseTo(0.2);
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
  });
  it('scores and ranks', () => {
    expect(scoreRound('perfect', 0)).toBe(100);
    expect(scoreRound('good', 1)).toBe(50);
    expect(rank(100)).not.toBe(rank(0));
  });
});

describe('rounds are fair', () => {
  for (const round of ROUNDS) {
    it(round.title, () => {
      if (round.kind === 'spot') return expect(round.stopAt).toBeGreaterThan(round.blinkAt);
      const hit = timeAt(round.segments, round.target) * 1000;
      expect(hit).toBeGreaterThan(900);
      // The player sees the ball on both sides of a speed pad before the light goes.
      if (round.blinkAt) expect(hit - round.blinkAt).toBeGreaterThan(JUDGE.slideMs.good * 2);
      if (round.boostAt) {
        expect(round.segments[0].to).toBe(round.boostAt);
        expect(round.blinkAt).toBeGreaterThan(timeAt(round.segments, round.boostAt) * 1000 + 150);
      }
    });
  }
});
