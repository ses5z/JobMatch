import { h, clear } from './dom.js';
import { catName, issueText } from './format.js';
import { t } from '../i18n/index.js';
import { CATEGORIES } from '../core/skills-dictionary.js';

const SECTION_LABEL = {
  required: 'keywords.required',
  preferred: 'keywords.preferred',
  general: 'keywords.general',
};

function chipList(items, good) {
  const ul = h('ul', { class: 'chips' });
  for (const k of items) {
    ul.append(
      h(
        'li',
        { class: `chip ${good ? 'chip-good' : 'chip-bad'}` },
        h('span', { 'aria-hidden': 'true' }, good ? '✔' : '✖'),
        k.term,
        h(
          'small',
          {},
          `· ${t(SECTION_LABEL[k.section])}${good ? ` · ${t('keywords.foundIn', { n: k.cvCount })}` : ''}`,
        ),
      ),
    );
  }
  return ul;
}

function grouped(items, good) {
  if (!items.length) return h('p', { class: 'muted' }, t('keywords.none'));
  const wrap = h('div', { class: 'stack' });
  for (const cat of CATEGORIES) {
    const list = items.filter((k) => k.category === cat);
    if (list.length)
      wrap.append(
        h('div', { class: 'cat-block' }, h('h4', {}, catName(cat)), chipList(list, good)),
      );
  }
  return wrap;
}

/** Build the highlighted CV (matches green, weak bullets yellow) with a click-to-explain box. */
export function highlightedCv(cv, result) {
  const explain = h('p', { class: 'explain', 'aria-live': 'polite' }, t('keywords.highlightHint'));
  const view = h('div', {
    class: 'cv-view',
    tabindex: '0',
    role: 'region',
    'aria-label': t('keywords.legend'),
  });
  const spans = [...result.keywords.spans].sort((a, b) => a.start - b.start);
  const weak = result.bullets.filter((b) => b.rating === 'weak').sort((a, b) => a.start - b.start);
  const byId = new Map(result.keywords.matched.map((k) => [k.id, k]));

  const matchNodes = (from, to) => {
    const out = [];
    let pos = from;
    for (const s of spans) {
      if (s.start < from || s.end > to || s.start < pos) continue;
      if (s.start > pos) out.push(cv.slice(pos, s.start));
      const kw = byId.get(s.id);
      const mark = h(
        'mark',
        { class: 'hl hl-match', tabindex: '0', role: 'button' },
        `✔ ${cv.slice(s.start, s.end)}`,
      );
      const show = (e) => {
        e.stopPropagation();
        explain.textContent = t('keywords.detailMatch', {
          term: kw.term,
          category: catName(kw.category),
          n: kw.cvCount,
          section: t(SECTION_LABEL[kw.section]),
        });
      };
      mark.addEventListener('click', show);
      mark.addEventListener(
        'keydown',
        (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), show(e)),
      );
      out.push(mark);
      pos = s.end;
    }
    if (pos < to) out.push(cv.slice(pos, to));
    return out;
  };

  let pos = 0;
  for (const b of weak) {
    if (b.start < pos) continue;
    view.append(...matchNodes(pos, b.start));
    const mark = h(
      'mark',
      { class: 'hl hl-weak', tabindex: '0', role: 'button', title: t('keywords.legendWeak') },
      '⚠ ',
      ...matchNodes(b.start, b.end),
    );
    const show = () => {
      explain.textContent = t('keywords.detailWeak', {
        score: b.score,
        issues: b.issues.map(issueText).join('; '),
      });
    };
    mark.addEventListener('click', show);
    mark.addEventListener(
      'keydown',
      (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), show()),
    );
    view.append(mark);
    pos = b.end;
  }
  view.append(...matchNodes(pos, cv.length));
  return h(
    'div',
    { class: 'card stack' },
    h('h3', {}, t('keywords.legend')),
    h(
      'div',
      { class: 'legend' },
      h('span', { class: 'chip chip-good' }, '✔ ', t('keywords.legendMatch')),
      h(
        'span',
        { class: 'chip', style: 'color:var(--warn);background:var(--warn-bg)' },
        '⚠ ',
        t('keywords.legendWeak'),
      ),
    ),
    view,
    explain,
  );
}

export function renderKeywords(result, cv) {
  return h(
    'div',
    { class: 'tabpanel' },
    h(
      'div',
      { class: 'grid-2' },
      h(
        'div',
        { class: 'card stack' },
        h('h3', {}, `✔ ${t('keywords.matched')} (${result.keywords.matched.length})`),
        grouped(result.keywords.matched, true),
      ),
      h(
        'div',
        { class: 'card stack' },
        h('h3', {}, `✖ ${t('keywords.missing')} (${result.keywords.missing.length})`),
        grouped(result.keywords.missing, false),
      ),
    ),
    highlightedCv(cv, result),
  );
}

export { clear };
