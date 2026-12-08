import { h } from './dom.js';
import { catName, ringColor, verdictKey } from './format.js';
import { t } from '../i18n/index.js';
import { CATEGORIES } from '../core/skills-dictionary.js';

/** Side-by-side score cards for compare mode. */
export function renderCompare(entries, activeIdx, onSelect) {
  if (entries.length < 2) return h('div');
  const best = Math.max(...entries.map((e) => e.result.overall));
  const grid = h('div', { class: 'compare' });
  entries.forEach((e, i) => {
    const r = e.result;
    const isBest = r.overall === best;
    const sub = h('div', { class: 'stack' });
    for (const cat of CATEGORIES) {
      const c = r.scores.categories[cat];
      if (c.score == null) continue;
      sub.append(
        h(
          'div',
          {},
          h(
            'div',
            { class: 'bar-head' },
            h('span', {}, catName(cat)),
            h('span', { class: 'num' }, `${Math.round(c.score)}%`),
          ),
          h(
            'div',
            { class: 'mini-bar' },
            h('span', { style: `width:${c.score}%;background:${ringColor(c.score)}` }),
          ),
        ),
      );
    }
    const missing = r.suggestions.missing
      .slice(0, 3)
      .map((m) => m.keyword.term)
      .join(', ');
    grid.append(
      h(
        'article',
        { class: 'card compare-card', 'data-selected': String(i === activeIdx) },
        isBest ? h('span', { class: 'best-flag' }, `★ ${t('compare.best')}`) : null,
        h('h3', {}, e.title || t('compare.posting', { n: i + 1 })),
        h(
          'p',
          { class: 'compare-score', style: `color:${ringColor(r.overall)}` },
          String(r.overall),
          h('small', { class: 'muted', style: 'font-size:1rem' }, ' /100'),
        ),
        h('p', { class: 'verdict' }, t(verdictKey(r.label))),
        sub,
        missing ? h('p', { class: 'bar-note' }, t('compare.missing', { list: missing })) : null,
        h(
          'button',
          {
            type: 'button',
            class: `btn btn-small ${i === activeIdx ? 'btn-accent' : ''}`,
            'aria-pressed': String(i === activeIdx),
            onclick: () => onSelect(i),
          },
          i === activeIdx ? `✔ ${t('compare.selected')}` : t('compare.select'),
        ),
      ),
    );
  });
  return h(
    'section',
    { class: 'stack', 'aria-label': t('compare.title') },
    h('h3', {}, t('compare.title')),
    grid,
  );
}
