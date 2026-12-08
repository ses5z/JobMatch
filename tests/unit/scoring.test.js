import { describe, it, expect } from 'vitest';
import {
  computeScores,
  estimateGain,
  scoreLabel,
  explainScoring,
  CATEGORY_WEIGHTS,
} from '../../src/core/scoring.js';

const kws = [
  { id: 'a', category: 'hard', weight: 2 },
  { id: 'b', category: 'hard', weight: 2 },
  { id: 'c', category: 'tools', weight: 1 },
  { id: 'd', category: 'soft', weight: 1 },
];

describe('computeScores', () => {
  it('is 100 when everything matches', () => {
    expect(computeScores(kws, ['a', 'b', 'c', 'd']).overall).toBe(100);
  });
  it('is 0 when nothing matches', () => {
    expect(computeScores(kws, []).overall).toBe(0);
  });
  it('computes weighted category scores', () => {
    const s = computeScores(kws, new Set(['a']));
    expect(s.categories.hard.score).toBe(50);
    expect(s.categories.tools.score).toBe(0);
    expect(s.categories.experience.score).toBeNull();
    const expected = Math.round(
      (CATEGORY_WEIGHTS.hard * 50) /
        (CATEGORY_WEIGHTS.hard + CATEGORY_WEIGHTS.tools + CATEGORY_WEIGHTS.soft),
    );
    expect(s.overall).toBe(expected);
  });
  it('handles no keywords', () => {
    expect(computeScores([], []).overall).toBe(0);
  });
  it('ignores unknown categories', () => {
    expect(computeScores([{ id: 'z', category: 'weird', weight: 1 }], []).overall).toBe(0);
  });
});

describe('estimateGain', () => {
  it('is positive for missing keywords and zero for matched', () => {
    expect(estimateGain(kws, ['a'], 'b')).toBeGreaterThan(0);
    expect(estimateGain(kws, ['a'], 'a')).toBe(0);
  });
  it('is larger for heavier keywords in the same category', () => {
    const k = [
      { id: 'x', category: 'hard', weight: 3 },
      { id: 'y', category: 'hard', weight: 1 },
    ];
    expect(estimateGain(k, [], 'x')).toBeGreaterThan(estimateGain(k, [], 'y'));
  });
  it('returns 0 with no keywords', () => {
    expect(estimateGain([], [], 'q')).toBe(0);
  });
});

describe('labels and explanation', () => {
  it('labels scores', () => {
    expect(scoreLabel(90)).toBe('excellent');
    expect(scoreLabel(65)).toBe('good');
    expect(scoreLabel(45)).toBe('fair');
    expect(scoreLabel(10)).toBe('low');
  });
  it('explains the formula', () => {
    const e = explainScoring(computeScores(kws, ['a']));
    expect(e.parts).toHaveLength(4);
    expect(e.parts.find((p) => p.category === 'experience').present).toBe(false);
    expect(e.formula).toContain('overall');
  });
});
