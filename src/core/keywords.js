import { SKILLS } from './skills-dictionary.js';
import { GENERIC_WORDS, STOP_WORDS, splitLines, stem, stemTokens, tokenize } from './tokenize.js';

export const SECTION_WEIGHT = { required: 2, general: 1, preferred: 0.5 };
const SECTION_RANK = { general: 1, preferred: 0, required: 2 };
const NON_DICT_FACTOR = 0.6;

const PREFERRED_RE =
  /(nice[- ]to[- ]have|preferred|bonus|a plus|good to have|desirable|desired|extra credit|bonus points|is a plus|are a plus)/i;
const REQUIRED_RE =
  /(requirements?|required|must[- ]have|minimum qualifications?|basic qualifications?|what you['’]?ll need|what you need|what we['’]?re looking for|who you are|qualifications|skills (&|and) experience)/i;
const GENERAL_RE =
  /(responsibilit|what you['’]?ll do|about|overview|the role|the job|duties|benefits|we offer|perks|who we are|what you will do|your impact)/i;

/** Phrase key of a surface form: stemmed tokens joined by a space. */
export function phraseKey(text) {
  return tokenize(text).map(stem).join(' ');
}

function buildDictIndex() {
  const index = new Map();
  let maxLen = 1;
  for (const entry of SKILLS) {
    for (const form of [entry.term, ...entry.aliases]) {
      const key = phraseKey(form);
      if (!key) continue;
      if (!index.has(key)) index.set(key, entry);
      maxLen = Math.max(maxLen, key.split(' ').length);
    }
  }
  return { index, maxLen };
}

const DICT = buildDictIndex();

/** Pre-computed list of all stem keys for a dictionary entry. */
function entryKeys(entry) {
  return [...new Set([entry.term, ...entry.aliases].map(phraseKey).filter(Boolean))];
}

/**
 * Greedy longest-match scan of stemmed tokens against a Map<key, value>.
 * Returns [{key, value, start, end}] with character offsets.
 */
export function scanPhrases(stemmed, index, maxLen) {
  const out = [];
  let i = 0;
  while (i < stemmed.length) {
    let hit = null;
    for (let len = Math.min(maxLen, stemmed.length - i); len >= 1; len--) {
      const key = stemmed
        .slice(i, i + len)
        .map((t) => t.stem)
        .join(' ');
      if (index.has(key)) {
        hit = { key, value: index.get(key), len };
        break;
      }
    }
    if (hit) {
      out.push({
        key: hit.key,
        value: hit.value,
        start: stemmed[i].start,
        end: stemmed[i + hit.len - 1].end,
      });
      i += hit.len;
    } else i++;
  }
  return out;
}

/** Find dictionary skills in any text. */
export function findSkills(text) {
  return scanPhrases(stemTokens(text), DICT.index, DICT.maxLen);
}

/** Classify each line of a posting as required / preferred / general. */
export function classifyLines(jobText) {
  const lines = splitLines(jobText);
  let current = 'general';
  const out = [];
  for (const line of lines) {
    const words = line.split(/\s+/).length;
    const isHeading =
      words <= 8 &&
      line.length <= 70 &&
      !/[.;]$/.test(line) &&
      !/[;]/.test(line) &&
      !/^[-•*–●▪■◦·>]/.test(line);
    if (isHeading) {
      if (PREFERRED_RE.test(line)) current = 'preferred';
      else if (REQUIRED_RE.test(line)) current = 'required';
      else if (GENERAL_RE.test(line)) current = 'general';
      out.push({ text: line, section: current, heading: true });
      continue;
    }
    for (const clause of line.split(/;|(?<=[.!?])\s+/)) {
      if (!clause.trim()) continue;
      let section = current;
      if (PREFERRED_RE.test(clause)) section = 'preferred';
      else if (/\b(required|must have|must-have|mandatory)\b/i.test(clause)) section = 'required';
      out.push({ text: clause.trim(), section, heading: false });
    }
  }
  return out;
}

function bestSection(a, b) {
  return SECTION_RANK[a] >= SECTION_RANK[b] ? a : b;
}

function computeWeight(section, count, isDict) {
  const w =
    SECTION_WEIGHT[section] * (1 + 0.25 * Math.min(count - 1, 4)) * (isDict ? 1 : NON_DICT_FACTOR);
  return Math.round(w * 100) / 100;
}

/**
 * Extract weighted keywords from a job posting.
 * @returns {Array<{id,term,category,group,source,count,section,weight,keys}>}
 */
export function extractKeywords(jobText, { maxExtra = 12 } = {}) {
  const lines = classifyLines(jobText);
  const dict = new Map();
  const grams = new Map();

  for (const { text, section, heading } of lines) {
    const stemmed = stemTokens(text);
    const hits = scanPhrases(stemmed, DICT.index, DICT.maxLen);
    const covered = new Set();
    for (const h of hits) {
      const e = h.value;
      const cur = dict.get(e.id) ?? { entry: e, count: 0, section: 'preferred', raw: h.key };
      cur.count += 1;
      cur.section = cur.count === 1 ? section : bestSection(cur.section, section);
      dict.set(e.id, cur);
      stemmed.forEach((t, i) => {
        if (t.start >= h.start && t.end <= h.end) covered.add(i);
      });
    }
    if (heading) continue;
    // n-gram candidates from tokens not covered and not stop/generic
    const ok = stemmed.map(
      (t, i) =>
        !covered.has(i) &&
        t.raw.length >= 3 &&
        !/^\d+$/.test(t.raw) &&
        !STOP_WORDS.has(t.raw) &&
        !GENERIC_WORDS.has(t.raw),
    );
    for (let i = 0; i < stemmed.length; i++) {
      for (let n = 1; n <= 3; n++) {
        if (i + n > stemmed.length) break;
        let all = true;
        for (let k = i; k < i + n; k++) if (!ok[k]) all = false;
        if (!all) break;
        const slice = stemmed.slice(i, i + n);
        const key = slice.map((t) => t.stem).join(' ');
        const cur = grams.get(key) ?? { key, n, count: 0, section: 'preferred', forms: new Map() };
        cur.count += 1;
        cur.section = cur.count === 1 ? section : bestSection(cur.section, section);
        const form = slice.map((t) => t.raw).join(' ');
        cur.forms.set(form, (cur.forms.get(form) ?? 0) + 1);
        grams.set(key, cur);
      }
    }
  }

  const keywords = [];
  for (const { entry, count, section } of dict.values()) {
    keywords.push({
      id: `d:${entry.id}`,
      term: entry.term,
      category: entry.category,
      group: entry.group,
      source: 'dictionary',
      count,
      section,
      weight: computeWeight(section, count, true),
      keys: entryKeys(entry),
    });
  }

  // choose extra keywords
  const candidates = [...grams.values()]
    .filter((g) => (g.n === 1 ? g.count >= 3 : g.count >= 2))
    .filter((g) => !DICT.index.has(g.key))
    .sort((a, b) => b.n - a.n || b.count - a.count);
  const chosen = [];
  for (const g of candidates) {
    if (chosen.length >= maxExtra) break;
    const covered = chosen.some((c) => ` ${c.key} `.includes(` ${g.key} `) && c.count >= g.count);
    if (covered) continue;
    chosen.push(g);
  }
  for (const g of chosen) {
    const term = [...g.forms.entries()].sort((a, b) => b[1] - a[1])[0][0];
    keywords.push({
      id: `n:${g.key}`,
      term,
      category: 'experience',
      group: 'Job-specific',
      source: 'text',
      count: g.count,
      section: g.section,
      weight: computeWeight(g.section, g.count, false),
      keys: [g.key],
    });
  }
  return keywords.sort(
    (a, b) => b.weight - a.weight || b.count - a.count || a.term.localeCompare(b.term),
  );
}

const NEGATORS = new Set([
  'never',
  'no',
  'without',
  'not',
  'cannot',
  'lack',
  'lacks',
  'lacking',
  'zero',
]);
const NEGATION_BREAK_RE = /[.;:!?\n,]|\b(but|however|except|although|though)\b/i;

/** True when a negator ("never used X", "no experience with X", "without X") precedes the hit in the same clause. */
function isNegated(text, tokens, hit) {
  let i = tokens.findIndex((t) => t.start >= hit.start);
  if (i < 0) i = tokens.length;
  for (let k = i - 1; k >= 0 && k >= i - 5; k--) {
    const t = tokens[k];
    if (NEGATION_BREAK_RE.test(text.slice(t.end, hit.start))) return false;
    const raw = t.raw.toLowerCase();
    const next = tokens[k + 1];
    if (NEGATORS.has(raw) || /n't$/.test(raw)) {
      if (raw === 'not' && next && /^(only|just|merely)$/i.test(next.raw)) return false;
      return true;
    }
  }
  return false;
}

/**
 * Match job keywords against a CV.
 * @returns {{matched: Array, missing: Array, spans: Array<{start,end,id}>}}
 */
export function matchKeywords(cvText, keywords) {
  const index = new Map();
  let maxLen = 1;
  for (const kw of keywords) {
    for (const key of kw.keys) {
      if (!index.has(key)) index.set(key, kw);
      maxLen = Math.max(maxLen, key.split(' ').length);
    }
  }
  const stemmed = stemTokens(cvText);
  const hits = scanPhrases(stemmed, index, maxLen).filter((h) => !isNegated(cvText, stemmed, h));
  const counts = new Map();
  for (const h of hits) counts.set(h.value.id, (counts.get(h.value.id) ?? 0) + 1);
  const matched = [];
  const missing = [];
  for (const kw of keywords) {
    const c = counts.get(kw.id) ?? 0;
    if (c > 0) matched.push({ ...kw, cvCount: c });
    else missing.push(kw);
  }
  const spans = hits.map((h) => ({
    start: h.start,
    end: h.end,
    id: h.value.id,
    term: h.value.term,
  }));
  return { matched, missing, spans };
}
