/**
 * Tokenization, stop words and a small suffix-stripping stemmer.
 * Pure functions, no DOM access.
 */

export const STOP_WORDS = new Set(
  (
    'a about above after again against all also am an and any are as at be because been before being ' +
    'below between both but by can could did do does doing down during each few for from further had ' +
    'has have having he her here hers herself him himself his how i if in into is it its itself just ' +
    'me more most my myself no nor not now of off on once only or other our ours ourselves out over ' +
    'own same she should so some such than that the their theirs them themselves then there these ' +
    'they this those through to too under until up very was we were what when where which while who ' +
    'whom why will with would you your yours yourself yourselves etc via per within without across ' +
    'among upon whether may might must shall us using use used'
  ).split(' '),
);

/** Words that appear in almost every job ad and carry no matching value. */
export const GENERIC_WORDS = new Set(
  (
    'ability able work working works team teams role roles job position candidate candidates company ' +
    'looking join years year experience experienced strong excellent good great new help helping ' +
    'including include includes related relevant required requirements preferred plus bonus ' +
    'responsibilities responsible opportunity opportunities environment well make making ensure ' +
    'support need needs needed like etc day days time full part career looking seeking apply ' +
    'application qualifications qualification skills skill knowledge understanding passion passionate ' +
    'proven demonstrated successful success business high level range various variety new one two three ' +
    'based across within us our we offer benefits salary location remote hybrid office intern internship ' +
    'junior senior entry degree bachelor master equivalent field area areas variety desire eager ' +
    'fast growing dynamic fun culture people person individual take part plan provide providing ' +
    'perform performing get also will wide diverse inclusive equal employer'
  ).split(' '),
);

const SPECIAL = [
  [/c\+\+/gi, 'cplusplus'],
  [/c#/gi, 'csharp'],
  [/f#/gi, 'fsharp'],
  [/\.net\b/gi, 'dotnet'],
  [/\bci\s*\/\s*cd\b/gi, 'cicd'],
  [/\ba\s*\/\s*b\b/gi, 'ab'],
  [/\bp\s*&\s*l\b/gi, 'pnl'],
  [/\br\s*&\s*d\b/gi, 'rnd'],
  [/\b([a-z]+)\.js\b/gi, '$1js'],
  [/[’‘]/g, "'"],
];

/** Normalize text before tokenizing: unify special tech tokens and quotes. */
export function normalize(text) {
  let out = String(text ?? '');
  for (const [re, rep] of SPECIAL) out = out.replace(re, rep);
  return out;
}

/**
 * Tokenize with character offsets into the ORIGINAL string when possible.
 * Offsets stay valid because special-token replacement is only used for
 * matching (see tokenizeOffsets which tokenizes the original text and maps tokens).
 */
export function tokenizeOffsets(text) {
  const src = String(text ?? '');
  const tokens = [];
  const re = /c\+\+|c#|f#|\.net\b|[\p{L}\p{N}]+(?:\.js\b)?/giu;
  let m;
  while ((m = re.exec(src)) !== null) {
    let raw = m[0].replace(/İ/g, 'i').toLowerCase();
    if (raw === 'c++') raw = 'cplusplus';
    else if (raw === 'c#') raw = 'csharp';
    else if (raw === 'f#') raw = 'fsharp';
    else if (raw === '.net') raw = 'dotnet';
    else if (raw.endsWith('.js')) raw = raw.slice(0, -3) + 'js';
    tokens.push({ raw, start: m.index, end: m.index + m[0].length });
  }
  // merge "ci/cd", "a/b", "p&l", "r&d" patterns
  const merged = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const n = tokens[i + 1];
    if (n) {
      const between = src.slice(t.end, n.start);
      const pair = t.raw + '|' + n.raw;
      const slash = /^\s*\/\s*$/.test(between);
      const amp = /^\s*&\s*$/.test(between);
      if (slash && pair === 'ci|cd') {
        merged.push({ raw: 'cicd', start: t.start, end: n.end });
        i++;
        continue;
      }
      if (slash && pair === 'a|b') {
        merged.push({ raw: 'ab', start: t.start, end: n.end });
        i++;
        continue;
      }
      if (amp && pair === 'p|l') {
        merged.push({ raw: 'pnl', start: t.start, end: n.end });
        i++;
        continue;
      }
      if (amp && pair === 'r|d') {
        merged.push({ raw: 'rnd', start: t.start, end: n.end });
        i++;
        continue;
      }
    }
    merged.push(t);
  }
  return merged;
}

export function tokenize(text) {
  return tokenizeOffsets(text).map((t) => t.raw);
}

const SUFFIXES = [
  'ements',
  'ement',
  'ments',
  'ment',
  'ations',
  'ation',
  'ings',
  'ing',
  'ers',
  'er',
  'ied',
  'ies',
  'ed',
  'es',
  's',
];

/**
 * Light stemmer. "managed", "managing", "management", "manager" -> "manag".
 * Short tokens (<=3 chars) and tokens with digits are left untouched.
 */
export function stem(word) {
  let w = String(word ?? '').toLowerCase();
  if (w.length <= 3 || /\d/.test(w)) return w;
  if (/(ss|us|is)$/.test(w) && w.endsWith('s')) {
    // "analysis", "business", "campus": do not strip the plural 's'
    w = w.replace(/(is)$/, 'i');
  } else {
    for (const suf of SUFFIXES) {
      if (w.endsWith(suf) && w.length - suf.length >= 3) {
        w =
          suf === 'ied' || suf === 'ies' ? w.slice(0, -suf.length) + 'y' : w.slice(0, -suf.length);
        break;
      }
    }
  }
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  if (w.length > 3 && w.endsWith('y')) w = w.slice(0, -1) + 'i';
  // undouble final consonant: "planning" -> "plann" -> "plan"
  if (w.length > 4 && /([bdfgmnprt])\1$/.test(w)) w = w.slice(0, -1);
  return w;
}

/** Tokenize then stem; returns stemmed tokens with offsets. */
export function stemTokens(text) {
  return tokenizeOffsets(text).map((t) => ({ ...t, stem: stem(t.raw) }));
}

export function isStopWord(w) {
  return STOP_WORDS.has(w);
}

/** Split into non-empty trimmed lines. */
export function splitLines(text) {
  return String(text ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

/** Split text into sentences (rough). */
export function splitSentences(text) {
  return String(text ?? '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function countWords(text) {
  return tokenize(text).length;
}

/** Rough English syllable counter, good enough for Flesch scoring. */
export function countSyllables(word) {
  const w = String(word)
    .toLowerCase()
    .replace(/[^\p{L}]/gu, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const cleaned = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = cleaned.match(/[aeiouyıöüâîû]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

/** Flesch Reading Ease score. Returns null for empty text. */
export function fleschReadingEase(text) {
  const sentences = Math.max(
    1,
    String(text ?? '')
      .split(/[.!?\n]+/)
      .filter((s) => /\w/.test(s)).length,
  );
  const words = String(text ?? '').match(/[\p{L}']+/gu) ?? [];
  if (words.length === 0) return null;
  const syll = words.reduce((a, w) => a + countSyllables(w), 0);
  const score = 206.835 - 1.015 * (words.length / sentences) - 84.6 * (syll / words.length);
  return Math.round(Math.max(0, Math.min(100, score)) * 10) / 10;
}
