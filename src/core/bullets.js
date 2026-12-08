import { VERB_SET, WEAK_STARTS, suggestVerbs } from './verbs.js';
import { countWords } from './tokenize.js';

const BULLET_RE = /^\s*(?:[•●▪■◦·*\-–—>]|\d+[.)]|\p{Extended_Pictographic}\uFE0F?)\s+/u;
const NUMBER_RE =
  /((?<![\p{L}\d])\d[\d,.]*\s*(%|k\b|m\b|x\b|\+)?|[$€£]\s?\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|dozen|dozens|hundred|hundreds|thousand|thousands|million|millions)\b)/iu;
const YEAR_CONTEXT_RE =
  /\b(?:in|since|during|from|until|by|to|of|through)\s+(?:19|20)\d{2}\b|[-–—]\s*(?:19|20)\d{2}\b|\b(?:19|20)\d{2}\s*[-–—]/gi;
const PRONOUN_RE = /\b(i|my|me|myself)\b/i;

const DATE_RANGE_RE =
  /\b(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(?:19|20)\d{2}\s*[-–—to]+\s*(?:present|current|now|(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(?:19|20)\d{2})/i;

/** Job-title / date lines are headers, not bullets. */
export function looksLikeRoleLine(text) {
  if (DATE_RANGE_RE.test(text) && text.split(/\s+/).length <= 14) return true;
  const words = text.split(/\s+/);
  const caps = words.filter((w) => /^[A-Z]/.test(w)).length;
  return words.length <= 10 && caps / words.length > 0.7;
}

/** Remove the bullet marker. */
export function stripMarker(line) {
  return line.replace(BULLET_RE, '').trim();
}

/** True if the line starts with a bullet marker. */
export function isBulletLine(line) {
  return BULLET_RE.test(line);
}

/**
 * Extract CV bullet points: marker lines anywhere + sentence-like lines
 * inside experience/projects sections.
 */
export function extractBullets(cvText, sections) {
  const src = String(cvText ?? '');
  const lines = src.split(/\r?\n/);
  const owner = sections?.owner;
  const inRange = new Set();
  for (const key of ['experience', 'projects']) {
    const r = sections?.ranges?.[key];
    if (r) for (let i = r.start; i < r.end; i++) inRange.add(i);
  }
  const out = [];
  let offset = 0;
  lines.forEach((line, i) => {
    const text = stripMarker(line);
    const words = countWords(text);
    const otherSection = owner?.[i] && owner[i] !== 'experience' && owner[i] !== 'projects';
    const marked = isBulletLine(line) && words >= 3 && !otherSection;
    const prose =
      inRange.has(i) &&
      !isBulletLine(line) &&
      words >= 7 &&
      !looksLikeRoleLine(text) &&
      /[a-z]/.test(text) &&
      !/^[A-Z\s,&|/\-–—0-9.]+$/.test(text);
    if (marked || prose) {
      const start = offset + line.indexOf(text);
      out.push({ text, line: i, start, end: start + text.length });
    }
    offset += line.length + (src.startsWith('\r\n', offset + line.length) ? 2 : 1);
  });
  return out;
}

export function startsWithWeakPhrase(text) {
  const lower = text.toLowerCase();
  return WEAK_STARTS.find((p) => lower === p || lower.startsWith(p + ' ')) ?? null;
}

export function firstWord(text) {
  const m = text.match(/^[\p{L}'-]+/u);
  return m ? m[0] : '';
}

const IRREGULAR_PAST = new Set(
  'ran made took gave got did drew grew held kept met sent spent taught won began chose found sold bought built led wrote'.split(
    ' ',
  ),
);

/** Is this word a strong action verb (past tense from the dictionary, or present-tense form)? */
export function isStrongVerb(word) {
  const w = word.toLowerCase();
  if (VERB_SET.has(w) || IRREGULAR_PAST.has(w)) return true;
  // present tense: "manage" -> "managed", "lead" -> "led"
  return VERB_SET.has(w + 'd') || VERB_SET.has(w + 'ed') || VERB_SET.has(w.replace(/y$/, 'ied'));
}

export function hasMetric(text) {
  return NUMBER_RE.test(text.replace(YEAR_CONTEXT_RE, ' '));
}

/**
 * Score a bullet 0-100: strong verb (35) + number/result (35) + length (20) + no pronoun (10).
 */
export function scoreBullet(text) {
  const words = countWords(text);
  const weak = startsWithWeakPhrase(text);
  const fw = firstWord(text);
  const strongVerb = !weak && isStrongVerb(fw);
  const metric = hasMetric(text);
  const goodLength = words >= 8 && words <= 30;
  const noPronoun = !PRONOUN_RE.test(text);
  let score = 0;
  if (strongVerb) score += 35;
  if (metric) score += 35;
  if (goodLength) score += 20;
  else if (words >= 6 && words <= 40) score += 10;
  if (noPronoun) score += 10;
  const issues = [];
  if (weak) issues.push('weak-start');
  else if (!strongVerb) issues.push('no-verb');
  if (!metric) issues.push('no-metric');
  if (words < 6) issues.push('too-short');
  else if (words > 35) issues.push('too-long');
  if (!noPronoun) issues.push('pronoun');
  const rating = score >= 70 ? 'strong' : score >= 45 ? 'ok' : 'weak';
  return { score, rating, issues, words, weakPhrase: weak, strongVerb, metric };
}

const WEAK_REPLACEMENTS = {
  'worked with': 'Collaborated with',
  'worked on': 'Delivered',
  'helped with': 'Supported',
  'helped to': 'Supported',
  helped: 'Supported',
  'assisted with': 'Supported',
  'assisted in': 'Supported',
  assisted: 'Supported',
  'participated in': 'Contributed to',
  'involved in': 'Contributed to',
  'contributed to': 'Delivered',
};

/** "managing" -> "Managed" when the past form is a known strong verb. */
function gerundToPast(word) {
  const base = word.toLowerCase().replace(/ing$/, '');
  const cands = [base + 'ed', base + 'd', base.slice(0, -1) + 'ed', base + 'ied'];
  const hit = cands.find((c) => VERB_SET.has(c));
  return hit ? hit.charAt(0).toUpperCase() + hit.slice(1) : null;
}

function lowerFirst(rest) {
  const [w1 = '', w2 = ''] = rest.split(/\s+/);
  const keepCase = /[A-Z]/.test(w1.slice(1)) || /^[A-Z]/.test(w2) || w1 === 'I';
  return keepCase ? rest : rest.charAt(0).toLowerCase() + rest.slice(1);
}

/** Build a concrete suggestion for a bullet. */
export function suggestRewrite(text, analysis = scoreBullet(text)) {
  const verbs = suggestVerbs(text, 4);
  let verb = verbs[0] ?? 'Led';
  let rest = text;
  if (analysis.weakPhrase) {
    rest = text.slice(analysis.weakPhrase.length).trim();
    verb = WEAK_REPLACEMENTS[analysis.weakPhrase] ?? verb;
    const g = rest.match(/^([A-Za-z]+ing)\b\s*/);
    if (g && !WEAK_REPLACEMENTS[analysis.weakPhrase]) {
      const past = gerundToPast(g[1]);
      if (past) {
        verb = past;
        rest = rest.slice(g[0].length);
      } else verb = 'Led work on';
    }
  } else if (analysis.strongVerb) {
    verb = firstWord(text);
    rest = text.slice(verb.length).trim();
  } else {
    const fw = firstWord(text);
    if (/ed$/i.test(fw) || IRREGULAR_PAST.has(fw.toLowerCase()))
      rest = text.slice(fw.length).trim();
  }
  rest = lowerFirst(rest.replace(/^(the|a|an)\s+/i, '').replace(/[.;]+$/, ''));
  const template = analysis.metric
    ? `${verb} ${rest}.`
    : `${verb} ${rest}, resulting in __% [improvement / growth / savings] in [metric] over [timeframe].`;
  return {
    verbs,
    template,
    metricTemplate: 'Add a number: "... by __%", "... for __ users", "... saving __ hours/week"',
  };
}

/** Analyze all bullets of a CV. */
export function analyzeBullets(cvText, sections) {
  return extractBullets(cvText, sections).map((b) => {
    const analysis = scoreBullet(b.text);
    const suggestion = analysis.rating === 'strong' ? null : suggestRewrite(b.text, analysis);
    return { ...b, ...analysis, suggestion };
  });
}
