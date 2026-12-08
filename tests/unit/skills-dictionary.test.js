import { describe, it, expect } from 'vitest';
import { SKILLS, CATEGORIES, skillCount, aliasCount } from '../../src/core/skills-dictionary.js';
import { ALL_VERBS, VERBS, suggestVerbs, pickVerbCategory } from '../../src/core/verbs.js';

describe('skills dictionary', () => {
  it('has at least 300 terms in 4 categories', () => {
    expect(skillCount()).toBeGreaterThanOrEqual(300);
    expect(aliasCount()).toBeGreaterThan(skillCount());
    for (const c of CATEGORIES) expect(SKILLS.some((s) => s.category === c)).toBe(true);
  });
  it('has unique canonical terms', () => {
    const names = SKILLS.map((s) => s.term.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });
  it('includes key aliases', () => {
    const js = SKILLS.find((s) => s.term === 'JavaScript');
    expect(js.aliases).toContain('js');
    const excel = SKILLS.find((s) => s.term === 'Excel');
    expect(excel.aliases).toContain('ms excel');
  });
});

describe('verbs', () => {
  it('has at least 150 verbs in categories', () => {
    expect(ALL_VERBS.length).toBeGreaterThanOrEqual(150);
    expect(Object.keys(VERBS).length).toBeGreaterThanOrEqual(8);
  });
  it('picks a category from topic', () => {
    expect(pickVerbCategory('social media content')).toBe('marketing');
    expect(pickVerbCategory('xyz qqq')).toBe('achievement');
  });
  it('suggests n verbs', () => {
    expect(suggestVerbs('data reports', 3)).toHaveLength(3);
    expect(suggestVerbs('data reports')[0]).toBe('Analyzed');
  });
});
