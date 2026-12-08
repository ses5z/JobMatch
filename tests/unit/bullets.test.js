import { describe, it, expect } from 'vitest';
import {
  extractBullets,
  scoreBullet,
  suggestRewrite,
  analyzeBullets,
  isStrongVerb,
  hasMetric,
  stripMarker,
  isBulletLine,
  startsWithWeakPhrase,
  firstWord,
  looksLikeRoleLine,
} from '../../src/core/bullets.js';
import { detectSections } from '../../src/core/sections.js';

describe('scoreBullet', () => {
  it('rates a strong bullet highly', () => {
    const r = scoreBullet('Managed Instagram campaigns, growing subscribers by 38% in 6 months');
    expect(r.rating).toBe('strong');
    expect(r.issues).toEqual([]);
  });
  it('flags weak starts and missing metrics', () => {
    const r = scoreBullet('Responsible for social media');
    expect(r.rating).toBe('weak');
    expect(r.issues).toEqual(expect.arrayContaining(['weak-start', 'no-metric', 'too-short']));
    expect(r.weakPhrase).toBe('responsible for');
  });
  it('flags pronouns and long bullets', () => {
    const r = scoreBullet('I ' + 'did something useful '.repeat(15));
    expect(r.issues).toEqual(expect.arrayContaining(['pronoun', 'too-long', 'no-verb']));
  });
  it('detects numbers in many forms', () => {
    for (const t of ['saved $5k', 'grew 20%', 'a team of 5', 'three projects', '2x faster'])
      expect(hasMetric(t)).toBe(true);
    expect(hasMetric('no numbers here')).toBe(false);
  });
});

describe('verbs and helpers', () => {
  it('recognizes strong verbs incl. present tense', () => {
    expect(isStrongVerb('Managed')).toBe(true);
    expect(isStrongVerb('manage')).toBe(true);
    expect(isStrongVerb('Responsible')).toBe(false);
  });
  it('strips markers', () => {
    expect(stripMarker('• Did X')).toBe('Did X');
    expect(stripMarker('1. Did X')).toBe('Did X');
    expect(isBulletLine('- x')).toBe(true);
    expect(isBulletLine('x')).toBe(false);
  });
  it('finds weak phrases and first words', () => {
    expect(startsWithWeakPhrase('Helped the team')).toBe('helped');
    expect(startsWithWeakPhrase('Led the team')).toBeNull();
    expect(firstWord('Çalıştı hard')).toBe('Çalıştı');
    expect(firstWord('123')).toBe('');
  });
  it('recognizes role/date lines', () => {
    expect(looksLikeRoleLine('Marketing Assistant, Acme Corp  Jun 2024 - Present')).toBe(true);
    expect(looksLikeRoleLine('Senior Data Analyst Acme Corp')).toBe(true);
    expect(looksLikeRoleLine('Built dashboards that saved the team 5 hours every week')).toBe(
      false,
    );
  });
});

describe('suggestRewrite', () => {
  it('replaces weak start with strong verb and a number template', () => {
    const s = suggestRewrite('Responsible for social media');
    expect(s.verbs[0]).toBe('Promoted');
    expect(s.template).toContain('__%');
    expect(s.template.startsWith('Promoted social media')).toBe(true);
  });
  it('maps weak phrases to fitting verbs', () => {
    expect(suggestRewrite('Worked with sales and design').template).toMatch(/^Collaborated with/);
  });
  it('keeps a strong verb and only adds a metric', () => {
    expect(suggestRewrite('Wrote weekly reports').template).toMatch(
      /^Wrote weekly reports, resulting/,
    );
  });
  it('does not add a template when a number exists', () => {
    expect(suggestRewrite('Helped 5 teams ship').template).not.toContain('__%');
  });
  it('replaces unknown past-tense verbs', () => {
    expect(suggestRewrite('Ran weekly meetings for clients').template).toMatch(
      /^(?!Grew ran)[A-Z]\w+ weekly meetings/,
    );
  });
  it('keeps proper nouns capitalized', () => {
    expect(suggestRewrite('Assisted with Google Analytics reporting').template).toContain(
      'Google Analytics',
    );
  });
});

describe('extractBullets / analyzeBullets', () => {
  const cv = `Name
EXPERIENCE
Marketing Assistant, Acme  Jun 2024 - Present
- Led a team of 5 to launch 3 campaigns
Built a weekly reporting process that saved the team many hours each week
- ok
SKILLS
- Excel and SQL for reporting purposes`;
  const sections = detectSections(cv);
  it('extracts marked bullets and prose in experience, skipping role lines', () => {
    const b = extractBullets(cv, sections);
    const texts = b.map((x) => x.text);
    expect(texts).toContain('Led a team of 5 to launch 3 campaigns');
    expect(texts.some((t) => t.startsWith('Built a weekly'))).toBe(true);
    expect(texts.some((t) => t.startsWith('Marketing Assistant'))).toBe(false);
    expect(texts).not.toContain('ok');
  });
  it('gives offsets that slice back to the bullet text', () => {
    for (const b of extractBullets(cv, sections)) expect(cv.slice(b.start, b.end)).toBe(b.text);
  });
  it('adds suggestions only for non-strong bullets', () => {
    const a = analyzeBullets(cv, sections);
    expect(a.find((x) => x.rating === 'strong').suggestion).toBeNull();
    expect(a.every((x) => typeof x.score === 'number')).toBe(true);
  });
  it('handles empty text', () => {
    expect(analyzeBullets('', detectSections(''))).toEqual([]);
    expect(extractBullets(null)).toEqual([]);
  });
});
