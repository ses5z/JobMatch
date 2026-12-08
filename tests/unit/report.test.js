import { describe, it, expect } from 'vitest';
import {
  analyze,
  formatReport,
  parseJobMeta,
  suggestPlacement,
  buildTailoredSummary,
  AnalysisError,
} from '../../src/core/report.js';
import { SAMPLE_CV, SAMPLE_JOBS } from '../../src/data/samples.js';

describe('analyze', () => {
  it('analyzes every sample posting', () => {
    for (const job of SAMPLE_JOBS) {
      const r = analyze(SAMPLE_CV, job.text);
      expect(r.overall).toBeGreaterThan(20);
      expect(r.overall).toBeLessThan(100);
      expect(r.keywords.matched.length + r.keywords.missing.length).toBe(r.keywords.all.length);
      expect(r.quickWins.length).toBeGreaterThan(0);
      expect(r.quickWins.length).toBeLessThanOrEqual(5);
      expect(r.suggestions.tailoredSummary).toContain('__');
    }
  });
  it('scores a CV that mirrors the posting higher', () => {
    const job = SAMPLE_JOBS[0].text;
    const mirror = analyze(job, job).overall;
    const unrelated = analyze('I love hiking and baking bread on weekends.', job).overall;
    expect(mirror).toBeGreaterThan(unrelated);
    expect(mirror).toBeGreaterThan(90);
  });
  it('throws typed errors for empty input', () => {
    expect(() => analyze('', 'job')).toThrow(AnalysisError);
    try {
      analyze('cv', '   ');
    } catch (e) {
      expect(e.code).toBe('empty-job');
    }
    try {
      analyze(null, 'job');
    } catch (e) {
      expect(e.code).toBe('empty-cv');
    }
  });
  it('handles Turkish and special characters', () => {
    const r = analyze('Çalışkan öğrenci. SQL ve Excel bilirim. ###', 'Requirements\nSQL, Excel');
    expect(r.keywords.matched.map((k) => k.term)).toEqual(expect.arrayContaining(['SQL', 'Excel']));
  });
  it('handles very long input quickly', () => {
    const cv = SAMPLE_CV.repeat(60);
    const t = Date.now();
    analyze(cv, SAMPLE_JOBS[0].text.repeat(20));
    expect(Date.now() - t).toBeLessThan(5000);
  });
  it('orders missing suggestions by weight and includes placement', () => {
    const r = analyze(SAMPLE_CV, SAMPLE_JOBS[0].text);
    const m = r.suggestions.missing;
    expect(m.length).toBeGreaterThan(0);
    expect(m[0].where.length).toBeGreaterThan(0);
    for (let i = 1; i < m.length; i++)
      expect(m[i - 1].keyword.weight).toBeGreaterThanOrEqual(m[i].keyword.weight);
  });
  it('adds structural quick wins for a poor CV', () => {
    const r = analyze('Just a name', SAMPLE_JOBS[1].text);
    expect(r.quickWins.some((w) => w.type === 'check')).toBe(true);
    expect(r.checks.find((c) => c.id === 'contact').status).toBe('fail');
  });
});

describe('parseJobMeta', () => {
  it('reads title and company', () => {
    expect(parseJobMeta('Data Analyst\nCompany: Acme')).toEqual({
      title: 'Data Analyst',
      company: 'Acme',
    });
    expect(parseJobMeta('Job Title: PM Intern\nEmployer - Foo').title).toBe('PM Intern');
  });
  it('reads company from first line', () => {
    expect(parseJobMeta('Analyst at Globex').company).toBe('Globex');
  });
  it('returns empties for empty text and long first lines', () => {
    expect(parseJobMeta('')).toEqual({ title: '', company: '' });
    expect(
      parseJobMeta('We are a large company that is hiring many people for various roles.').title,
    ).toBe('');
  });
});

describe('suggestions', () => {
  it('places keywords by category', () => {
    const sections = { found: ['skills', 'experience'] };
    expect(suggestPlacement({ category: 'tools', term: 'X' }, sections).where).toEqual(['skills']);
    expect(suggestPlacement({ category: 'soft', term: 'X' }, sections).where).toEqual([
      'experience',
    ]);
    expect(suggestPlacement({ category: 'experience', term: 'X' }, { found: [] }).where).toEqual([
      'experience',
      'summary',
    ]);
    expect(suggestPlacement({ category: 'hard', term: 'X' }, sections).hint).toContain('Skills');
    expect(suggestPlacement({ category: 'weird', term: 'X' }, sections).where).toEqual([
      'experience',
    ]);
  });
  it('builds a fill-in summary', () => {
    const matched = [
      { category: 'hard', term: 'SQL' },
      { category: 'soft', term: 'Teamwork' },
      { category: 'experience', term: 'Reporting' },
    ];
    const missing = [{ category: 'tools', term: 'Tableau' }];
    const s = buildTailoredSummary({ title: 'Analyst', company: 'Acme' }, matched, missing);
    expect(s).toContain('Analyst');
    expect(s).toContain('SQL');
    expect(s).toContain('Tableau');
    expect(s).toContain('Acme');
    expect(buildTailoredSummary({}, [], [])).toContain('[core skill 1]');
  });
});

describe('formatReport', () => {
  it('produces a plain-text report', () => {
    const txt = formatReport(analyze(SAMPLE_CV, SAMPLE_JOBS[0].text));
    expect(txt).toContain('Overall match:');
    expect(txt).toContain('Missing keywords:');
    expect(txt).toContain('[PASS]');
    expect(txt).toContain('Tailored summary draft');
    expect(txt).toContain('Weak bullets');
  });
});
