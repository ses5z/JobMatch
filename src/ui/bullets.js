import { h } from './dom.js';
import { issueText, RATING_ICON } from './format.js';
import { t } from '../i18n/index.js';

export function renderBullets(result) {
  const b = result.bullets;
  if (!b.length)
    return h(
      'div',
      { class: 'tabpanel' },
      h('div', { class: 'card' }, h('p', {}, t('bullets.none'))),
    );
  const count = (r) => b.filter((x) => x.rating === r).length;
  const tbody = h('tbody');
  for (const x of b) {
    const fix = x.suggestion
      ? h(
          'div',
          { class: 'fix' },
          h('code', {}, x.suggestion.template),
          h(
            'div',
            { class: 'verbs', role: 'group', 'aria-label': t('bullets.altVerbs') },
            ...x.suggestion.verbs.map((v) => h('span', {}, v)),
          ),
          !x.metric ? h('span', { class: 'bar-note' }, t('bullets.numberTip')) : null,
        )
      : h('span', { class: 'muted' }, '—');
    tbody.append(
      h(
        'tr',
        {},
        h('td', { 'data-label': t('bullets.bullet') }, x.text),
        h(
          'td',
          { 'data-label': t('bullets.score') },
          h('span', { class: 'mono' }, String(x.score)),
        ),
        h(
          'td',
          { 'data-label': t('bullets.rating') },
          h(
            'span',
            { class: `rating rating-${x.rating}` },
            RATING_ICON[x.rating],
            ' ',
            t(`bullets.${x.rating}`),
          ),
        ),
        h(
          'td',
          { 'data-label': t('bullets.issues') },
          x.issues.length
            ? h('ul', { class: 'plain' }, ...x.issues.map((i) => h('li', {}, issueText(i))))
            : '—',
        ),
        h('td', { 'data-label': t('bullets.fix') }, fix),
      ),
    );
  }
  return h(
    'div',
    { class: 'tabpanel' },
    h(
      'div',
      { class: 'card stack' },
      h('h3', {}, t('bullets.title')),
      h(
        'p',
        { class: 'muted' },
        t('bullets.summary', {
          n: b.length,
          strong: count('strong'),
          ok: count('ok'),
          weak: count('weak'),
        }),
      ),
      h(
        'div',
        { class: 'table-wrap' },
        h(
          'table',
          { class: 'responsive' },
          h('caption', {}, t('bullets.caption')),
          h(
            'thead',
            {},
            h(
              'tr',
              {},
              ...['bullet', 'score', 'rating', 'issues', 'fix'].map((k) =>
                h('th', { scope: 'col' }, t(`bullets.${k}`)),
              ),
            ),
          ),
          tbody,
        ),
      ),
    ),
  );
}
