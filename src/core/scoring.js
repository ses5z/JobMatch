import { CATEGORIES } from './skills-dictionary.js';

/** Weight of each category in the overall score (renormalized over present categories). */
export const CATEGORY_WEIGHTS = { hard: 0.35, tools: 0.25, soft: 0.15, experience: 0.25 };

const round1 = (n) => Math.round(n * 10) / 10;

/**
 * Compute category scores and the overall match score.
 * @param {Array} keywords  all job keywords (with id, category, weight)
 * @param {Set<string>|Array<string>} matchedIds ids of keywords found in the CV
 */
export function computeScores(keywords, matchedIds) {
  const matched = matchedIds instanceof Set ? matchedIds : new Set(matchedIds);
  const categories = {};
  for (const cat of CATEGORIES) categories[cat] = { total: 0, matchedWeight: 0, count: 0, hits: 0 };
  for (const kw of keywords) {
    const c = categories[kw.category];
    if (!c) continue;
    c.total += kw.weight;
    c.count += 1;
    if (matched.has(kw.id)) {
      c.matchedWeight += kw.weight;
      c.hits += 1;
    }
  }
  let weighted = 0;
  let weightSum = 0;
  for (const cat of CATEGORIES) {
    const c = categories[cat];
    c.score = c.total > 0 ? round1((c.matchedWeight / c.total) * 100) : null;
    if (c.total > 0) {
      weighted += CATEGORY_WEIGHTS[cat] * c.score;
      weightSum += CATEGORY_WEIGHTS[cat];
    }
  }
  const overall = weightSum > 0 ? Math.round(weighted / weightSum) : 0;
  return { overall, categories, weightSum };
}

/** Exact (unrounded) overall used for gain estimates. */
function rawOverall(keywords, matched) {
  const s = computeScores(keywords, matched);
  let weighted = 0;
  for (const cat of CATEGORIES) {
    const c = s.categories[cat];
    if (c.total > 0) weighted += CATEGORY_WEIGHTS[cat] * ((c.matchedWeight / c.total) * 100);
  }
  return s.weightSum > 0 ? weighted / s.weightSum : 0;
}

/** Points the overall score would gain if the given keyword were added to the CV. */
export function estimateGain(keywords, matchedIds, keywordId) {
  const base = new Set(matchedIds);
  if (base.has(keywordId)) return 0;
  const before = rawOverall(keywords, base);
  base.add(keywordId);
  return Math.round((rawOverall(keywords, base) - before) * 10) / 10;
}

export function scoreLabel(score) {
  if (score >= 80) return 'excellent';
  if (score >= 60) return 'good';
  if (score >= 40) return 'fair';
  return 'low';
}

/** Describe the formula for the "How is this calculated?" box. */
export function explainScoring(scores) {
  const parts = CATEGORIES.map((cat) => ({
    category: cat,
    weight: CATEGORY_WEIGHTS[cat],
    present: scores.categories[cat].total > 0,
    score: scores.categories[cat].score,
  }));
  return {
    parts,
    formula: 'overall = Σ(weight × category score) / Σ(weights of categories present)',
  };
}
