import { countWords, fleschReadingEase } from './tokenize.js';
import { firstWord, hasMetric } from './bullets.js';
import { REQUIRED_SECTIONS } from './sections.js';

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /\+?\d[\d\s().-]{7,}\d/g;
const YEAR_RANGE_RE = /\b(?:19|20)\d{2}\s*[-–—/]\s*(?:(?:19|20)\d{2}|present|current|now)\b/gi;

/** A phone number has 9-15 digits. Year ranges such as "2018 - 2023" are ignored. */
export function hasPhone(text) {
  const cleaned = text.replace(YEAR_RANGE_RE, ' ');
  return (cleaned.match(PHONE_RE) ?? []).some((m) => {
    const digits = m.replace(/\D/g, '').length;
    return digits >= 9 && digits <= 15;
  });
}
const LINKEDIN_RE = /linkedin\.com\/in\/[\w-]+|linkedin\.com\/[\w/-]+/i;

const MONTHS =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';

const check = (id, status, params = {}, message = '') => ({ id, status, params, message });

export function checkContact(text) {
  const email = EMAIL_RE.test(text);
  const phone = hasPhone(text);
  const linkedin = LINKEDIN_RE.test(text);
  const params = { email, phone, linkedin };
  if (email && phone && linkedin)
    return check('contact', 'pass', params, 'Email, phone and LinkedIn found.');
  if (email && phone)
    return check('contact', 'warn', params, 'Email and phone found, but no LinkedIn URL.');
  const missing = [!email && 'email', !phone && 'phone number'].filter(Boolean).join(' and ');
  return check(
    'contact',
    'fail',
    { ...params, missing },
    `Missing ${missing}. ATS and recruiters need them.`,
  );
}

export function checkLength(text) {
  const words = countWords(text);
  const params = { words };
  if (words < 150) return check('length', 'fail', params, `Only ${words} words: far too short.`);
  if (words < 300)
    return check('length', 'warn', params, `${words} words: a bit short, aim for 300-1000.`);
  if (words <= 1000) return check('length', 'pass', params, `${words} words: good length.`);
  if (words <= 1400)
    return check('length', 'warn', params, `${words} words: long, aim for 1-2 pages.`);
  return check('length', 'fail', params, `${words} words: too long for most ATS and recruiters.`);
}

/** Classify date formats found in a CV. */
export function dateFormats(text) {
  const found = { 'Mon YYYY': 0, 'MM/YYYY': 0, 'YYYY-MM': 0, 'YYYY only': 0 };
  const monthYear = new RegExp(`\\b(?:${MONTHS})\\.?\\s+(?:19|20)\\d{2}\\b`, 'gi');
  found['Mon YYYY'] = (text.match(monthYear) ?? []).length;
  found['MM/YYYY'] = (text.match(/\b(?:0?[1-9]|1[0-2])\/(?:19|20)\d{2}\b/g) ?? []).length;
  found['YYYY-MM'] = (text.match(/\b(?:19|20)\d{2}[-/.](?:0[1-9]|1[0-2])\b/g) ?? []).length;
  const stripped = text
    .replace(monthYear, ' ')
    .replace(/\b(?:0?[1-9]|1[0-2])\/(?:19|20)\d{2}\b/g, ' ')
    .replace(/\b(?:19|20)\d{2}[-/.](?:0[1-9]|1[0-2])\b/g, ' ');
  found['YYYY only'] = stripped
    .split(/\r?\n/)
    .filter(
      (l) =>
        /\b(?:19|20)\d{2}\s*[-–—]\s*(?:(?:19|20)\d{2}|present|current)\b/i.test(l) ||
        /\b(?:19|20)\d{2}\s*\)?\s*$/.test(l),
    )
    .reduce((n, l) => n + (l.match(/\b(?:19|20)\d{2}\b/g) ?? []).length, 0);
  return found;
}

export function checkDates(text) {
  const found = dateFormats(text);
  const used = Object.entries(found).filter(([k, n]) => n > 0 && k !== 'YYYY only');
  const yearOnly = found['YYYY only'];
  const total = used.reduce((a, [, n]) => a + n, 0) + yearOnly;
  const params = { formats: used.map(([k]) => k), total };
  if (total === 0) return check('dates', 'warn', params, 'No dates found. Add dates to each role.');
  if (used.length > 1)
    return check(
      'dates',
      'warn',
      params,
      `Mixed date formats (${used.map(([k]) => k).join(', ')}). Pick one.`,
    );
  if (used.length === 1 && yearOnly > 2 && yearOnly >= used[0][1])
    return check(
      'dates',
      'warn',
      params,
      `Dates mix ${used[0][0]} with bare years. Be consistent.`,
    );
  return check('dates', 'pass', params, 'Date formats are consistent.');
}

export function checkMetrics(bullets) {
  const total = bullets.length;
  const withNumbers = bullets.filter((b) => hasMetric(b.text)).length;
  const ratio = total ? withNumbers / total : 0;
  const pct = Math.round(ratio * 100);
  const params = { total, withNumbers, pct };
  if (total === 0) return check('metrics', 'warn', params, 'No bullet points found to measure.');
  if (ratio >= 0.4)
    return check(
      'metrics',
      'pass',
      params,
      `${pct}% of bullets have numbers (${withNumbers}/${total}).`,
    );
  if (ratio >= 0.2)
    return check('metrics', 'warn', params, `Only ${pct}% of bullets have numbers. Aim for 40%+.`);
  return check(
    'metrics',
    'fail',
    params,
    `Only ${pct}% of bullets have numbers. Quantify your impact.`,
  );
}

export function checkPronouns(text) {
  const matches = text.match(/(?<![\p{L}\d'])(?:i|my|me|myself|we|our)(?![\p{L}\d'])/giu) ?? [];
  const count = matches.length;
  const params = { count };
  if (count <= 2) return check('pronouns', 'pass', params, 'Almost no first-person pronouns.');
  if (count <= 6)
    return check(
      'pronouns',
      'warn',
      params,
      `${count} pronouns (I, my, we...). Drop them from bullets.`,
    );
  return check(
    'pronouns',
    'fail',
    params,
    `${count} pronouns (I, my, we...). CVs should be written without them.`,
  );
}

export function checkRepeatedVerbs(bullets) {
  const counts = new Map();
  for (const b of bullets) {
    const w = firstWord(b.text).toLowerCase();
    if (w) counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const repeated = [...counts.entries()].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]);
  const params = { repeated: repeated.map(([w, n]) => ({ word: w, count: n })) };
  if (repeated.length === 0) return check('verbs', 'pass', params, 'Bullet openers are varied.');
  const label = repeated.map(([w, n]) => `"${w}" x${n}`).join(', ');
  const status = repeated.some(([, n]) => n >= 5) ? 'fail' : 'warn';
  return check(
    'verbs',
    status,
    { ...params, label },
    `Repeated openers: ${label}. Vary your verbs.`,
  );
}

export function checkReadability(text) {
  const score = fleschReadingEase(text);
  const params = { score };
  if (score === null) return check('readability', 'fail', params, 'Not enough text to measure.');
  if (score < 15)
    return check('readability', 'fail', params, `Flesch ${score}: very dense. Shorten sentences.`);
  if (score < 30)
    return check('readability', 'warn', params, `Flesch ${score}: dense. Simplify wording.`);
  if (score <= 90) return check('readability', 'pass', params, `Flesch ${score}: readable.`);
  return check('readability', 'warn', params, `Flesch ${score}: very thin. Add substance.`);
}

export function checkSections(sections) {
  const missing = sections.missing;
  const params = { missing, found: sections.found };
  const core = ['experience', 'education', 'skills'].filter((s) => missing.includes(s));
  if (core.length)
    return check('sections', 'fail', params, `Missing key section(s): ${core.join(', ')}.`);
  if (missing.length)
    return check(
      'sections',
      'warn',
      params,
      `Recommended section(s) missing: ${missing.join(', ')}.`,
    );
  return check('sections', 'pass', params, `All ${REQUIRED_SECTIONS.length} sections found.`);
}

/** Run every ATS check. */
export function runChecks(cvText, sections, bullets) {
  return [
    checkContact(cvText),
    checkSections(sections),
    checkLength(cvText),
    checkDates(cvText),
    checkMetrics(bullets),
    checkPronouns(cvText),
    checkRepeatedVerbs(bullets),
    checkReadability(cvText),
  ];
}

export function summarizeChecks(checks) {
  const s = { pass: 0, warn: 0, fail: 0 };
  for (const c of checks) s[c.status]++;
  return s;
}
