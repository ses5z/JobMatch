import { describe, it, expect } from 'vitest';
import {
  tokenize,
  tokenizeOffsets,
  stem,
  stemTokens,
  isStopWord,
  splitLines,
  splitSentences,
  countWords,
  countSyllables,
  fleschReadingEase,
  normalize,
} from '../../src/core/tokenize.js';

describe('tokenize', () => {
  it('lowercases and splits words', () => {
    expect(tokenize('Hello, World! 2024')).toEqual(['hello', 'world', '2024']);
  });
  it('keeps special tech tokens', () => {
    expect(tokenize('C++ C# Node.js .NET CI/CD A/B P&L R&D')).toEqual([
      'cplusplus',
      'csharp',
      'nodejs',
      'dotnet',
      'cicd',
      'ab',
      'pnl',
      'rnd',
    ]);
  });
  it('handles F# and empty/nullish input', () => {
    expect(tokenize('F#')).toEqual(['fsharp']);
    expect(tokenize('')).toEqual([]);
    expect(tokenize(null)).toEqual([]);
    expect(tokenize(undefined)).toEqual([]);
  });
  it('handles Turkish and accented characters', () => {
    expect(tokenize('Çalışma deneyimi İstanbul şğü')).toEqual([
      'çalışma',
      'deneyimi',
      'i̇stanbul',
      'şğü',
    ]);
  });
  it('ignores special characters and emojis', () => {
    expect(tokenize('!!! ### 😀 ~~~')).toEqual([]);
  });
  it('returns offsets into the original string', () => {
    const t = tokenizeOffsets('  Hi there');
    expect(t[0]).toMatchObject({ raw: 'hi', start: 2, end: 4 });
  });
  it('copes with very long text', () => {
    const text = 'word '.repeat(50000);
    expect(tokenize(text)).toHaveLength(50000);
  });
  it('normalize unifies tokens and quotes', () => {
    expect(normalize('C++ and node.js’s')).toBe("cplusplus and nodejs's");
    expect(normalize(null)).toBe('');
  });
});

describe('stem', () => {
  it('conflates management word family', () => {
    const forms = ['managed', 'managing', 'management', 'manager', 'manage'].map(stem);
    expect(new Set(forms).size).toBe(1);
  });
  it('conflates analyze family', () => {
    expect(new Set(['analyze', 'analyzed', 'analyzing'].map(stem)).size).toBe(1);
  });
  it('conflates plurals and y/ies', () => {
    expect(stem('strategies')).toBe(stem('strategy'));
    expect(stem('campaigns')).toBe(stem('campaign'));
  });
  it('leaves short words and numbers alone', () => {
    expect(stem('sql')).toBe('sql');
    expect(stem('ab')).toBe('ab');
    expect(stem('web3d')).toBe('web3d');
    expect(stem('')).toBe('');
    expect(stem(null)).toBe('');
  });
  it('does not strip s from analysis/business', () => {
    expect(stem('business')).toBe('business');
    expect(stem('analysis')).toBe('analysi');
  });
  it('undoubles consonants', () => {
    expect(stem('planning')).toBe(stem('plan'));
  });
  it('stemTokens carries raw and offsets', () => {
    expect(stemTokens('Managing teams')[0]).toMatchObject({ raw: 'managing', stem: 'manag' });
  });
});

describe('helpers', () => {
  it('knows stop words', () => {
    expect(isStopWord('the')).toBe(true);
    expect(isStopWord('python')).toBe(false);
  });
  it('splits lines', () => {
    expect(splitLines('a\n\n  b \r\nc')).toEqual(['a', 'b', 'c']);
    expect(splitLines(null)).toEqual([]);
  });
  it('splits sentences', () => {
    expect(splitSentences('One. Two! Three?')).toHaveLength(3);
  });
  it('counts words', () => {
    expect(countWords('one two  three')).toBe(3);
  });
  it('counts syllables', () => {
    expect(countSyllables('cat')).toBe(1);
    expect(countSyllables('management')).toBeGreaterThanOrEqual(3);
    expect(countSyllables('')).toBe(0);
    expect(countSyllables('1234')).toBe(0);
  });
  it('computes Flesch score within bounds', () => {
    const easy = fleschReadingEase('The cat sat. The dog ran. We had fun.');
    const hard = fleschReadingEase(
      'Institutional characteristics notwithstanding, comprehensive organizational transformation necessitates multidimensional interdisciplinary collaboration.',
    );
    expect(easy).toBeGreaterThan(hard);
    expect(easy).toBeLessThanOrEqual(100);
    expect(hard).toBeGreaterThanOrEqual(0);
    expect(fleschReadingEase('')).toBeNull();
  });
});
