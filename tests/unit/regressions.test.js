import { describe, it, expect } from 'vitest';
import { analyze, formatReport, parseJobMeta } from '../../src/core/report.js';
import { checkContact, checkDates, checkPronouns, hasPhone } from '../../src/core/ats-checks.js';
import {
  analyzeBullets,
  extractBullets,
  hasMetric,
  scoreBullet,
  stripMarker,
  suggestRewrite,
} from '../../src/core/bullets.js';
import { detectSections } from '../../src/core/sections.js';
import { extractKeywords, matchKeywords } from '../../src/core/keywords.js';
import { fleschReadingEase, tokenize } from '../../src/core/tokenize.js';

// Regression tests for issues found by the independent audit.

describe('tailored summary honesty', () => {
  it('never claims an experience keyword that is missing from the CV', () => {
    const job =
      'Customer Success Lead\nRequirements\n- Experience in customer insights and revenue growth\n- Proven track record in client success\n- SQL';
    const cv =
      'Sam Lee\nsam@example.com\n\nExperience\n- Coordinated 14 staff rotas across two shifts\n\nSkills\nExcel, SQL';
    const s = analyze(cv, job).suggestions.tailoredSummary;
    expect(s).not.toMatch(/track record in (customer|client|revenue)/i);
    expect(s).toContain('[key responsibility]');
  });
});

describe('contact check', () => {
  it('does not treat a year range as a phone number', () => {
    expect(hasPhone('Data Analyst, Acme | 2018 - 2023')).toBe(false);
    expect(checkContact('jane@example.com\nAcme | 2018 - 2023').status).toBe('fail');
  });
  it('still accepts real phone formats', () => {
    for (const p of ['+1 555 010 4477', '(555) 010-4477', '+44 7700 900123', '0532 123 45 67'])
      expect(hasPhone(p)).toBe(true);
  });
});

describe('bullet extraction', () => {
  it('ignores marked lines in Skills and other sections', () => {
    const cv =
      'Experience\n- Led a team of 4 analysts to build dashboards\n\nSkills\n• Python, SQL, Excel\n• Tableau and Power BI\n\nCertifications\n- AWS Certified Cloud Practitioner exam passed';
    const texts = analyzeBullets(cv, detectSections(cv)).map((b) => b.text);
    expect(texts).toEqual(['Led a team of 4 analysts to build dashboards']);
  });
  it('does not treat unlisted headings as part of Experience', () => {
    const cv =
      'Experience\n- Led a team of 4 analysts to build dashboards\n\nCertifications\nGoogle Analytics Individual Qualification issued by Google in 2021\n\nEducation\nBA';
    const texts = extractBullets(cv, detectSections(cv)).map((b) => b.text);
    expect(texts).toHaveLength(1);
    expect(detectSections(cv).found).toEqual(['experience', 'education']);
  });
  it('keeps correct offsets with CRLF line endings', () => {
    const cv =
      'Jane\r\nExperience\r\n- Led a team of 4 analysts to build dashboards\r\n- Built 3 reports for 12 managers weekly\r\n';
    for (const b of extractBullets(cv, detectSections(cv)))
      expect(cv.slice(b.start, b.end)).toBe(b.text);
  });
  it('strips emoji bullet markers', () => {
    expect(stripMarker('✅ Increased sales by 30% in one year')).toBe(
      'Increased sales by 30% in one year',
    );
    expect(scoreBullet('Increased sales by 30% in one year').issues).toEqual([]);
  });
});

describe('metrics and verbs', () => {
  it('does not count years or product names as metrics', () => {
    expect(hasMetric('Built a React app in 2022')).toBe(false);
    expect(hasMetric('Stored backups on S3 buckets')).toBe(false);
    expect(hasMetric('Sold B2B software to clients')).toBe(false);
    expect(hasMetric('Worked there from 2019 - 2021')).toBe(false);
  });
  it('still counts real numbers', () => {
    expect(hasMetric('Led a team of forty engineers')).toBe(true);
    expect(hasMetric('Grew revenue 25%')).toBe(true);
    expect(hasMetric('Served 2000 customers')).toBe(true);
    expect(hasMetric('Saved $5k')).toBe(true);
  });
  it('recognizes irregular past-tense verbs', () => {
    expect(scoreBullet('Sold 40 licences across the region').strongVerb).toBe(true);
    expect(scoreBullet('Provided bedside care for 6 patients every shift').strongVerb).toBe(true);
    expect(scoreBullet('Ran weekly standups for 5 engineers').strongVerb).toBe(true);
  });
  it('rewrites gerunds after weak openers sensibly', () => {
    expect(suggestRewrite('Responsible for managing the monthly budget').template).toMatch(
      /^Managed monthly budget/,
    );
    expect(suggestRewrite('Responsible for coordinating handovers').template).not.toMatch(
      /ing handovers/,
    );
    expect(suggestRewrite('Responsible for zorbing the stuff').template).toMatch(
      /^Led work on zorbing/,
    );
  });
});

describe('keyword classification and dictionary', () => {
  it('keeps "Nice to have" active after a sentence-like line', () => {
    const k = extractKeywords(
      'Data Analyst\n\nNice to have\nYou have a passion for data\nKubernetes\nTerraform',
    );
    for (const t of ['Kubernetes', 'Terraform'])
      expect(k.find((x) => x.term === t).section).toBe('preferred');
  });
  it('handles unicode bullet glyphs before headings', () => {
    const k = extractKeywords('Requirements\n● SQL\nNice to have\n● Python');
    expect(k.find((x) => x.term === 'SQL').section).toBe('required');
    expect(k.find((x) => x.term === 'Python').section).toBe('preferred');
  });
  it('maps PM to project management', () => {
    const k = extractKeywords('Requirements\n- PM experience');
    expect(k.map((x) => x.term)).toContain('Project Management');
    expect(
      matchKeywords(
        'Led PM for three launches',
        extractKeywords('Requirements\n- Project Management'),
      ).matched,
    ).toHaveLength(1);
  });
  it('does not match the plain word "go" as the Go language', () => {
    expect(extractKeywords('Requirements\n- We are ready to go.').map((x) => x.term)).not.toContain(
      'Golang',
    );
    expect(extractKeywords('Requirements\n- Experience with golang').map((x) => x.term)).toContain(
      'Golang',
    );
  });
});

describe('Turkish text', () => {
  it('lower-cases İ without a combining dot', () => {
    expect(tokenize('İstanbul')).toEqual(['istanbul']);
    const k = extractKeywords(
      'Requirements\n- İstanbul office\n- İstanbul office hours\n- İstanbul office team\n- İstanbul office desk',
    );
    const m = matchKeywords('I worked in Istanbul office', k.length ? k : []);
    expect(m.matched.length + m.missing.length).toBe(k.length);
  });
  it('measures readability on whole Turkish words', () => {
    const tr = fleschReadingEase(
      'Ekibi yöneterek projeyi müşteri için zamanında teslim ettim ve her hafta herkesi bilgilendirdim.',
    );
    expect(tr).toBeGreaterThanOrEqual(0);
    expect(tr).toBeLessThanOrEqual(100);
  });
  it('does not count Turkish "için" as the pronoun I', () => {
    expect(checkPronouns('Veri analizi için SQL sorguları yazdım').params.count).toBe(0);
    expect(checkPronouns('I led my team').params.count).toBe(2);
  });
});

describe('reporting', () => {
  it('flags postings without recognizable keywords', () => {
    const r = analyze(
      'Jane Doe\njane@example.com\nEngineer',
      'We are a friendly family. Bring your energy and enthusiasm.',
    );
    expect(r.noKeywords).toBe(true);
    expect(analyze('Jane\nSQL', 'Requirements\n- SQL').noKeywords).toBe(false);
  });
  it('strips the company from the job title', () => {
    expect(parseJobMeta('Senior Data Analyst at Northwind\nRequirements').title).toBe(
      'Senior Data Analyst',
    );
  });
  it('ignores bare numbers that are not dates', () => {
    const cv =
      'Jan 2019 - Present\nLed the team to serve 2000 customers and 2001 accounts\nMar 2017 - Dec 2018';
    expect(checkDates(cv).status).toBe('pass');
  });
  it('puts blocking structural fixes before keyword wins', () => {
    const r = analyze(
      'Sam Lee\nsam@example.com\nExperience\nCashier at Shop.\nSkills\nExcel',
      'Senior Data Analyst\nRequirements\n- SQL\n- Tableau\n- Communication\n- Stakeholder management',
    );
    expect(r.quickWins[0].id).toBe('contact');
  });
  it('localizes the plain-text report through hooks', () => {
    const r = analyze('Sam\nSQL', 'Requirements\n- SQL');
    const txt = formatReport(r, {
      labels: { overall: 'Genel uyum', matched: 'Eşleşen' },
      verdict: () => 'iyi',
    });
    expect(txt).toContain('Genel uyum: ');
    expect(txt).toContain('(iyi)');
    expect(txt).toContain('Eşleşen:');
    expect(txt).not.toContain('Overall match');
  });
});

describe('negation and sentence-level preferred cues', () => {
  it('does not count negated skills as matches', async () => {
    const { extractKeywords, matchKeywords } = await import('../../src/core/keywords.js');
    const kws = extractKeywords('Requirements: Python, Excel, SQL.');
    const cv =
      'I have never used Excel. No experience with SQL. Worked without Python. Built dashboards.';
    const { matched } = matchKeywords(cv, kws);
    expect(matched.map((k) => k.term)).not.toEqual(expect.arrayContaining(['Excel']));
    expect(matched.length).toBe(0);
  });
  it('still counts positive mentions, including "not only X but"', async () => {
    const { extractKeywords, matchKeywords } = await import('../../src/core/keywords.js');
    const kws = extractKeywords('Requirements: Python, Excel.');
    const { matched } = matchKeywords(
      'Not only Python but Excel daily. Never again without tests, I used Python.',
      kws,
    );
    expect(matched.map((k) => k.term).sort()).toEqual(['Excel', 'Python']);
  });
  it('applies "is a plus" only to its own sentence', async () => {
    const { extractKeywords } = await import('../../src/core/keywords.js');
    const kws = extractKeywords(
      'Requirements:\nStrong Python skills. Docker is a plus. Experience with SQL.',
    );
    const by = Object.fromEntries(kws.map((k) => [k.term, k.section]));
    expect(by.Docker).toBe('preferred');
    expect(by.Python).toBe('required');
    expect(by.SQL).toBe('required');
  });
});
