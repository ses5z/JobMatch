import { extractKeywords, matchKeywords } from './keywords.js';
import { computeScores, estimateGain, explainScoring, scoreLabel } from './scoring.js';
import { detectSections } from './sections.js';
import { analyzeBullets } from './bullets.js';
import { runChecks, summarizeChecks } from './ats-checks.js';
import { countWords, splitLines } from './tokenize.js';

export class AnalysisError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const PLACEMENT = {
  hard: ['skills', 'experience'],
  tools: ['skills', 'projects'],
  soft: ['summary', 'experience'],
  experience: ['experience', 'summary'],
};

/** Where a missing keyword could be added in the CV. */
export function suggestPlacement(keyword, sections) {
  const preferred = PLACEMENT[keyword.category] ?? ['experience'];
  const present = preferred.filter((s) => sections.found.includes(s));
  const where = present.length ? present : preferred;
  const hint =
    keyword.category === 'tools' || keyword.category === 'hard'
      ? `List "${keyword.term}" in your Skills section and prove it in an Experience bullet (only if true).`
      : keyword.category === 'soft'
        ? `Show "${keyword.term}" through a concrete bullet or in your Summary.`
        : `Weave "${keyword.term}" into an Experience bullet or your Summary.`;
  return { where, hint };
}

/** Best-effort job title and company from a posting. */
export function parseJobMeta(jobText) {
  const lines = splitLines(jobText);
  let title = '';
  let company = '';
  for (const line of lines) {
    const t = line.match(/^(?:job title|position|role|title)\s*[:-]\s*(.+)$/i);
    if (t && !title) title = t[1].trim();
    const c = line.match(/^(?:company|employer|organization|organisation)\s*[:-]\s*(.+)$/i);
    if (c && !company) company = c[1].trim();
  }
  if (!title && lines[0] && lines[0].split(/\s+/).length <= 8 && !/[.!?]$/.test(lines[0]))
    title = lines[0]
      .replace(/\s+(?:at|@)\s+.*$/i, '')
      .replace(/\s*[-–|@].*$/, '')
      .trim();
  if (!company) {
    const at = (lines[0] ?? '').match(/\s(?:at|@)\s+([A-Z][\w&. -]{1,30})$/);
    if (at) company = at[1].trim();
  }
  return { title, company };
}

function listJoin(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** Fill-in-the-blank summary tailored to the job. */
export function buildTailoredSummary(meta, matched, missing) {
  const title = meta.title || 'professional';
  const strengths = matched
    .filter((k) => k.category === 'hard' || k.category === 'tools')
    .slice(0, 3)
    .map((k) => k.term);
  const topMissing = missing
    .filter((k) => k.category === 'hard' || k.category === 'tools')
    .slice(0, 2)
    .map((k) => k.term);
  const soft = matched.find((k) => k.category === 'soft');
  // Only claim experience the CV actually shows.
  const focus =
    matched.find((k) => k.category === 'experience') ??
    matched.find(
      (k) => k.category === 'hard' && !strengths.includes(k.term) && k.term.split(' ').length > 1,
    );
  const s1 = `[Adjective] ${title} with __ years of experience in ${strengths.length ? listJoin(strengths) : '[core skill 1], [core skill 2]'}.`;
  const s2 = `Proven track record in ${focus ? focus.term.toLowerCase() : '[key responsibility]'}${soft ? `, with strong ${soft.term.toLowerCase()}` : ''}, for example [achievement] that led to __% [growth/savings] in [timeframe].`;
  const s3 = `Eager to bring ${topMissing.length ? listJoin(topMissing) + ' and ' : ''}[your strongest skill] to ${meta.company || 'your team'} to help [goal from the posting].`;
  return [s1, s2, s3].join(' ');
}

/** Top 5 changes that gain the most. */
export function buildQuickWins(ctx) {
  const { keywords, matchedIds, missing, sections, checks, bullets } = ctx;
  const wins = [];
  for (const kw of missing) {
    const gain = estimateGain(keywords, matchedIds, kw.id);
    const place = suggestPlacement(kw, sections);
    wins.push({
      type: 'keyword',
      id: kw.id,
      priority: gain,
      gain,
      params: { term: kw.term, where: place.where.join(' / ') },
      text: `Add "${kw.term}" (${place.where.join(' / ')}). Estimated +${gain} points.`,
    });
  }
  const byId = Object.fromEntries(checks.map((c) => [c.id, c]));
  const structural = [];
  const push = (id, priority, text, params = {}) =>
    structural.push({ type: 'check', id, priority, gain: null, params, text });
  if (byId.contact.status === 'fail')
    push('contact', 99, 'Add a professional email and phone number at the top.');
  if (byId.sections.status === 'fail')
    push(
      'sections',
      5.5,
      `Add the missing section(s): ${byId.sections.params.missing.join(', ')}.`,
      { missing: byId.sections.params.missing.join(', ') },
    );
  const weak = bullets.filter((b) => b.rating === 'weak');
  if (weak.length)
    push(
      'bullets',
      4.5,
      `Rewrite ${weak.length} weak bullet point(s) with a strong verb and a number.`,
      { n: weak.length },
    );
  if (byId.metrics.status !== 'pass')
    push('metrics', 4, 'Quantify more bullets: add %, $, volumes or time saved.');
  if (byId.pronouns.status !== 'pass')
    push('pronouns', 2, 'Remove "I", "my" and "we" from your bullet points.');
  if (byId.verbs.status !== 'pass') push('verbs', 1.8, 'Vary the verbs that start your bullets.');
  if (byId.dates.status !== 'pass')
    push('dates', 1.5, 'Use one consistent date format (e.g. "Jan 2024").');
  if (byId.contact.status === 'warn')
    push('contactWarn', 1.2, 'Add your LinkedIn URL to the header.');
  if (byId.length.status !== 'pass')
    push('length', 1.5, 'Adjust the CV length to about one or two pages (300-1000 words).');
  const kwTop = wins.sort((a, b) => b.priority - a.priority).slice(0, 3);
  const stTop = structural.sort((a, b) => b.priority - a.priority);
  const picked = [...kwTop, ...stTop.slice(0, 2)];
  const rest = [...wins.slice(3), ...stTop.slice(2)].sort((a, b) => b.priority - a.priority);
  while (picked.length < 5 && rest.length) picked.push(rest.shift());
  return picked.sort((a, b) => b.priority - a.priority).slice(0, 5);
}

/**
 * Full analysis: CV text vs one job posting.
 */
export function analyze(cvText, jobText) {
  const cv = String(cvText ?? '');
  const job = String(jobText ?? '');
  if (!cv.trim()) throw new AnalysisError('empty-cv', 'CV text is empty.');
  if (!job.trim()) throw new AnalysisError('empty-job', 'Job posting text is empty.');

  const keywords = extractKeywords(job);
  const { matched, missing, spans } = matchKeywords(cv, keywords);
  const matchedIds = new Set(matched.map((k) => k.id));
  const scores = computeScores(keywords, matchedIds);
  const sections = detectSections(cv);
  const bullets = analyzeBullets(cv, sections);
  const checks = runChecks(cv, sections, bullets);
  const meta = { ...parseJobMeta(job), cvWords: countWords(cv), jobWords: countWords(job) };
  const missingSuggestions = missing.map((kw) => ({
    keyword: kw,
    gain: estimateGain(keywords, matchedIds, kw.id),
    ...suggestPlacement(kw, sections),
  }));
  missingSuggestions.sort((a, b) => b.keyword.weight - a.keyword.weight || b.gain - a.gain);
  return {
    meta,
    overall: scores.overall,
    noKeywords: keywords.length === 0,
    label: scoreLabel(scores.overall),
    scores,
    explain: explainScoring(scores),
    keywords: { all: keywords, matched, missing, spans },
    sections,
    bullets,
    checks,
    checkSummary: summarizeChecks(checks),
    suggestions: {
      missing: missingSuggestions,
      tailoredSummary: buildTailoredSummary(meta, matched, missing),
    },
    quickWins: buildQuickWins({ keywords, matchedIds, missing, sections, checks, bullets }),
  };
}

const ICON = { pass: '[PASS]', warn: '[WARN]', fail: '[FAIL]' };

const DEFAULT_LABELS = {
  job: 'Job',
  overall: 'Overall match',
  keywords: 'keywords',
  matched: 'Matched keywords',
  missing: 'Missing keywords',
  ats: 'ATS checks',
  quickWins: 'Top quick wins',
  weak: 'Weak bullets',
  summary: 'Tailored summary draft',
  noKeywords: 'No recognizable keywords were found in the job posting, so no score can be given.',
};

/**
 * Plain-text report for copy / print.
 * Pass `labels` and the `checkText` / `quickText` / `categoryName` / `verdict` hooks to localize it.
 */
export function formatReport(
  result,
  { title = 'JobMatch report', labels = {}, checkText, quickText, categoryName, verdict } = {},
) {
  const r = result;
  const L = { ...DEFAULT_LABELS, ...labels };
  const lines = [];
  lines.push(title, '='.repeat(title.length));
  if (r.meta.title) lines.push(`${L.job}: ${r.meta.title}`);
  lines.push(`${L.overall}: ${r.overall}/100 (${verdict ? verdict(r.label) : r.label})`);
  if (r.noKeywords) lines.push(L.noKeywords);
  for (const [cat, c] of Object.entries(r.scores.categories))
    if (c.score !== null)
      lines.push(
        `  ${categoryName ? categoryName(cat) : cat}: ${c.score}/100 (${c.hits}/${c.count} ${L.keywords})`,
      );
  lines.push('', `${L.matched}: ` + (r.keywords.matched.map((k) => k.term).join(', ') || '-'));
  lines.push(`${L.missing}: ` + (r.keywords.missing.map((k) => k.term).join(', ') || '-'));
  lines.push('', `${L.ats}:`);
  for (const c of r.checks)
    lines.push(`  ${ICON[c.status]} ${c.id}: ${checkText ? checkText(c) : c.message}`);
  lines.push('', `${L.quickWins}:`);
  r.quickWins.forEach((w, i) => lines.push(`  ${i + 1}. ${quickText ? quickText(w) : w.text}`));
  const weak = r.bullets.filter((b) => b.rating === 'weak').slice(0, 5);
  if (weak.length) {
    lines.push('', `${L.weak}:`);
    for (const b of weak) lines.push(`  - "${b.text}" -> ${b.suggestion?.template ?? ''}`);
  }
  lines.push('', `${L.summary}:`, '  ' + r.suggestions.tailoredSummary);
  return lines.join('\n');
}
