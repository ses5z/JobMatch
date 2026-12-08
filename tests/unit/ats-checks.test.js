import { describe, it, expect } from 'vitest';
import {
  checkContact,
  checkLength,
  checkDates,
  dateFormats,
  checkMetrics,
  checkPronouns,
  checkRepeatedVerbs,
  checkReadability,
  checkSections,
  runChecks,
  summarizeChecks,
} from '../../src/core/ats-checks.js';
import { detectSections } from '../../src/core/sections.js';

const bullets = (...t) => t.map((text) => ({ text }));

describe('contact', () => {
  it('passes with email, phone and LinkedIn', () => {
    expect(checkContact('a@b.co +1 555 010 4477 linkedin.com/in/jane-doe').status).toBe('pass');
  });
  it('warns without LinkedIn', () => {
    expect(checkContact('a@b.co +1 555 010 4477').status).toBe('warn');
  });
  it('fails without email', () => {
    const r = checkContact('+1 555 010 4477');
    expect(r.status).toBe('fail');
    expect(r.params.missing).toBe('email');
  });
  it('fails on empty text', () => {
    expect(checkContact('').status).toBe('fail');
  });
});

describe('length', () => {
  const w = (n) => 'word '.repeat(n);
  it.each([
    [50, 'fail'],
    [200, 'warn'],
    [500, 'pass'],
    [1200, 'warn'],
    [2000, 'fail'],
  ])('%i words -> %s', (n, status) => expect(checkLength(w(n)).status).toBe(status));
});

describe('dates', () => {
  it('passes for consistent Mon YYYY', () => {
    expect(checkDates('Jan 2020 - Mar 2022, June 2022 - Present').status).toBe('pass');
  });
  it('warns for mixed formats', () => {
    const r = checkDates('Jan 2020 - 03/2022');
    expect(r.status).toBe('warn');
    expect(r.params.formats).toHaveLength(2);
  });
  it('warns for no dates', () => {
    expect(checkDates('nothing').status).toBe('warn');
  });
  it('warns when month dates mix with many bare years', () => {
    expect(checkDates('Jan 2020 and 2019, 2018, 2017').status).toBe('warn');
  });
  it('classifies formats', () => {
    const f = dateFormats('Jan 2020, 01/2021, 2022-03, 1999');
    expect(f).toEqual({ 'Mon YYYY': 1, 'MM/YYYY': 1, 'YYYY-MM': 1, 'YYYY only': 1 });
  });
});

describe('metrics', () => {
  it('passes with 40%+ numeric bullets', () => {
    expect(checkMetrics(bullets('Grew 20%', 'Led 5 people', 'Did stuff')).status).toBe('pass');
  });
  it('warns 20-39%', () => {
    expect(checkMetrics(bullets('Grew 20%', 'a', 'b', 'c')).status).toBe('warn');
  });
  it('fails <20%', () => {
    expect(checkMetrics(bullets('a', 'b', 'c', 'd', 'e', 'f')).status).toBe('fail');
  });
  it('warns when there are no bullets', () => {
    expect(checkMetrics([]).status).toBe('warn');
  });
});

describe('pronouns', () => {
  it('counts first-person pronouns', () => {
    expect(checkPronouns('Led teams.').status).toBe('pass');
    expect(checkPronouns('I did my work and I led me').status).toBe('warn');
    expect(checkPronouns('I I I I I I I my').status).toBe('fail');
  });
});

describe('repeated verbs', () => {
  it('passes with varied openers', () => {
    expect(checkRepeatedVerbs(bullets('Led a', 'Built b', 'Led c')).status).toBe('pass');
  });
  it('warns on 3 repeats and fails on 5', () => {
    expect(checkRepeatedVerbs(bullets('Led a', 'Led b', 'Led c')).status).toBe('warn');
    expect(checkRepeatedVerbs(bullets(...Array(5).fill('Led x'))).status).toBe('fail');
  });
});

describe('readability', () => {
  it('fails on empty text', () => {
    expect(checkReadability('').status).toBe('fail');
  });
  it('warns on very easy text and passes on moderate text', () => {
    expect(checkReadability('I am. You are. We go. It is.').status).toBe('warn');
    expect(
      checkReadability(
        'Built weekly reports in Excel that tracked marketing KPIs for the whole team.',
      ).status,
    ).toBe('pass');
  });
  it('fails on dense text', () => {
    expect(
      checkReadability(
        'Institutional characteristics notwithstanding comprehensive organizational transformation necessitates multidimensional interdisciplinary collaboration across geographically distributed stakeholders.',
      ).status,
    ).toBe('fail');
  });
});

describe('sections check and runChecks', () => {
  it('fails when core sections are missing', () => {
    expect(checkSections(detectSections('Summary\nHi')).status).toBe('fail');
  });
  it('warns when only optional sections are missing', () => {
    expect(checkSections(detectSections('Experience\na\nEducation\nb\nSkills\nc')).status).toBe(
      'warn',
    );
  });
  it('passes with everything', () => {
    const cv = 'Summary\na\nExperience\nb\nEducation\nc\nSkills\nd\nProjects\ne';
    expect(checkSections(detectSections(cv)).status).toBe('pass');
  });
  it('runs all checks and summarizes', () => {
    const cv = 'Summary\nx';
    const checks = runChecks(cv, detectSections(cv), []);
    expect(checks.map((c) => c.id)).toEqual([
      'contact',
      'sections',
      'length',
      'dates',
      'metrics',
      'pronouns',
      'verbs',
      'readability',
    ]);
    const s = summarizeChecks(checks);
    expect(s.pass + s.warn + s.fail).toBe(8);
  });
});
