import { h } from './dom.js';
import { scoreRing, barRow } from './score.js';
import { catName, quickWinText, verdictKey } from './format.js';
import { t } from '../i18n/index.js';
import { CATEGORY_WEIGHTS } from '../core/scoring.js';
import { CATEGORIES } from '../core/skills-dictionary.js';

export function renderOverview(result) {
  const r = result;
  const bars = h('div', { class: 'bars' });
  for (const cat of CATEGORIES) {
    const c = r.scores.categories[cat];
    bars.append(
      barRow(
        catName(cat),
        c.score,
        c.total > 0
          ? t('score.keywordsFound', { hits: c.hits, count: c.count })
          : t('score.notInPosting'),
      ),
    );
  }
  const pct = (k) => Math.round(CATEGORY_WEIGHTS[k] * 100);
  const how = h(
    'details',
    {},
    h('summary', {}, t('how.title')),
    h(
      'div',
      {},
      h('p', {}, t('how.p1')),
      h('p', {}, t('how.p2')),
      h('p', {}, t('how.p3')),
      h('p', { class: 'formula' }, t('how.formula')),
      h(
        'p',
        { class: 'muted' },
        t('how.weights', {
          hard: pct('hard'),
          tools: pct('tools'),
          soft: pct('soft'),
          experience: pct('experience'),
        }),
      ),
    ),
  );
  const wins = h('ol', { class: 'wins' });
  for (const w of r.quickWins)
    wins.append(
      h(
        'li',
        { class: 'win' },
        h('span', {}, quickWinText(w)),
        w.gain != null ? h('span', { class: 'gain' }, t('suggestions.gain', { n: w.gain })) : null,
      ),
    );
  return h(
    'div',
    { class: 'tabpanel' },
    r.noKeywords
      ? h(
          'p',
          { class: 'check check-warn', role: 'alert' },
          h('span', { class: 'icon', 'aria-hidden': 'true' }, '⚠'),
          h('span', {}, t('results.noKeywords')),
        )
      : null,
    h(
      'div',
      { class: 'grid-2' },
      h(
        'div',
        { class: 'card score-card' },
        h('h3', {}, t('score.overall')),
        scoreRing(r.overall),
        h('p', { class: 'verdict' }, t(verdictKey(r.label))),
        r.meta.title ? h('p', { class: 'muted' }, r.meta.title) : null,
      ),
      h('div', { class: 'card stack' }, h('h3', {}, t('score.sub')), bars, how),
    ),
    h(
      'div',
      { class: 'card stack' },
      h('h3', {}, t('suggestions.quickWins')),
      h('p', { class: 'muted' }, t('suggestions.quickWinsHint')),
      wins,
    ),
  );
}
