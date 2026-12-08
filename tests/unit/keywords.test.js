import { describe, it, expect } from 'vitest';
import {
  extractKeywords,
  matchKeywords,
  findSkills,
  classifyLines,
  phraseKey,
  scanPhrases,
} from '../../src/core/keywords.js';

const JOB = `Marketing Analyst
Requirements
- SQL and Excel required
- Experience with JS
Nice to have
- Python
Responsibilities
- Build dashboards and manage campaigns`;

describe('findSkills', () => {
  it('matches aliases and abbreviations', () => {
    const t = (s) => findSkills(s).map((m) => m.value.term);
    expect(t('I know JS')).toContain('JavaScript');
    expect(t('Skilled in MS Excel')).toContain('Excel');
    expect(t('Microsoft Excel expert')).toContain('Excel');
    expect(t('PM experience, project management')).toContain('Project Management');
    expect(t('Built with Node.js and C++')).toEqual(expect.arrayContaining(['Node.js', 'C++']));
  });
  it('prefers the longest match', () => {
    expect(findSkills('Excel VBA macros').map((m) => m.value.term)).toContain('Excel VBA');
  });
  it('handles empty text', () => {
    expect(findSkills('')).toEqual([]);
  });
  it('returns character offsets', () => {
    const [m] = findSkills('We use SQL daily');
    expect('We use SQL daily'.slice(m.start, m.end)).toBe('SQL');
  });
  it('matches stemmed variants', () => {
    expect(findSkills('analysing data').map((m) => m.value.term)).toContain('Data Analysis');
  });
});

describe('classifyLines', () => {
  it('assigns sections', () => {
    const lines = classifyLines(JOB);
    const by = (t) => lines.find((l) => l.text.includes(t)).section;
    expect(by('SQL')).toBe('required');
    expect(by('Python')).toBe('preferred');
    expect(by('dashboards')).toBe('general');
  });
  it('detects inline preferred cues per clause', () => {
    const lines = classifyLines('Requirements\nSQL; Python is a plus');
    expect(lines.map((l) => l.section)).toEqual(['required', 'required', 'preferred']);
  });
  it('detects inline required cues', () => {
    const lines = classifyLines('About us\nSQL is required for this role.');
    expect(lines[1].section).toBe('required');
  });
});

describe('extractKeywords', () => {
  const kws = extractKeywords(JOB);
  const get = (t) => kws.find((k) => k.term === t);
  it('weights required above general above preferred', () => {
    expect(get('SQL').weight).toBeGreaterThan(get('Python').weight);
    expect(get('SQL').section).toBe('required');
    expect(get('Python').section).toBe('preferred');
    expect(get('Reporting Dashboards') ?? get('Data Visualization')).toBeTruthy();
  });
  it('maps alias JS to JavaScript', () => {
    expect(get('JavaScript')).toBeTruthy();
  });
  it('rewards repetition', () => {
    const k = extractKeywords('Requirements\nSQL\nSQL\nSQL');
    const one = extractKeywords('Requirements\nSQL');
    expect(k[0].weight).toBeGreaterThan(one[0].weight);
    expect(k[0].count).toBe(3);
  });
  it('extracts frequent non-dictionary phrases', () => {
    const text = 'Responsibilities\n' + 'Maintain warehouse safety audits.\n'.repeat(3);
    const k = extractKeywords(text);
    expect(k.some((x) => x.source === 'text' && x.term.includes('warehouse'))).toBe(true);
  });
  it('returns [] for empty text', () => {
    expect(extractKeywords('')).toEqual([]);
  });
  it('ignores stop words and generic words', () => {
    const k = extractKeywords('the the the the experience experience experience');
    expect(k).toEqual([]);
  });
  it('is robust against special characters', () => {
    expect(() => extractKeywords('###\n$$$ %%% (((( ))))\n\u0000 😀')).not.toThrow();
  });
  it('handles very long text', () => {
    const big = 'Requirements\n- SQL and Excel and Python\n'.repeat(2000);
    const k = extractKeywords(big);
    expect(k.find((x) => x.term === 'SQL')).toBeTruthy();
  });
});

describe('matchKeywords', () => {
  const kws = extractKeywords(JOB);
  it('matches synonyms in the CV', () => {
    const { matched, missing } = matchKeywords('I wrote JavaScript and used microsoft excel', kws);
    expect(matched.map((k) => k.term)).toEqual(expect.arrayContaining(['JavaScript', 'Excel']));
    expect(missing.map((k) => k.term)).toContain('SQL');
  });
  it('matches stems: managing ~ manage', () => {
    const k = extractKeywords('Requirements\n- Team management');
    const { matched } = matchKeywords('I was managing a team', k);
    expect(matched.length).toBe(1);
  });
  it('returns spans for highlighting', () => {
    const cv = 'Used SQL daily';
    const { spans } = matchKeywords(cv, kws);
    expect(cv.slice(spans[0].start, spans[0].end)).toBe('SQL');
  });
  it('handles empty CV', () => {
    const { matched, missing } = matchKeywords('', kws);
    expect(matched).toEqual([]);
    expect(missing).toHaveLength(kws.length);
  });
  it('handles Turkish text without errors', () => {
    expect(() => matchKeywords('Deneyimli İstanbul çalışanı, SQL bilir', kws)).not.toThrow();
  });
});

describe('phraseKey / scanPhrases', () => {
  it('builds stemmed keys', () => {
    expect(phraseKey('Managing Teams')).toBe('manag team');
  });
  it('scans custom indexes', () => {
    const index = new Map([['manag team', 'x']]);
    const toks = [
      { stem: 'manag', start: 0, end: 5 },
      { stem: 'team', start: 6, end: 10 },
    ];
    expect(scanPhrases(toks, index, 2)).toHaveLength(1);
  });
});
