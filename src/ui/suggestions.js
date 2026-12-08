import { h, toast } from './dom.js';
import { hintText, placementText, quickWinText } from './format.js';
import { t } from '../i18n/index.js';

export function renderSuggestions(result) {
  const wins = h('ol', { class: 'wins' });
  for (const w of result.quickWins)
    wins.append(
      h(
        'li',
        { class: 'win' },
        h('span', {}, quickWinText(w)),
        w.gain != null ? h('span', { class: 'gain' }, t('suggestions.gain', { n: w.gain })) : null,
      ),
    );

  const miss = h('ul', { class: 'miss-list' });
  for (const m of result.suggestions.missing) {
    miss.append(
      h(
        'li',
        { class: 'miss-item' },
        h(
          'header',
          {},
          h('span', {}, `✖ ${m.keyword.term}`),
          h('span', { class: 'gain' }, t('suggestions.gain', { n: m.gain })),
        ),
        h('span', { class: 'bar-note' }, `${t('suggestions.whereTo')}: ${placementText(m.where)}`),
        h('span', {}, hintText(m.keyword)),
      ),
    );
  }
  const summary = result.suggestions.tailoredSummary;
  const copy = h(
    'button',
    {
      type: 'button',
      class: 'btn btn-small',
      onclick: async () => {
        try {
          await navigator.clipboard.writeText(summary);
          toast(t('suggestions.copiedSummary'));
        } catch {
          toast(t('results.copyFailed'));
        }
      },
    },
    t('suggestions.copySummary'),
  );
  return h(
    'div',
    { class: 'tabpanel' },
    h(
      'div',
      { class: 'card stack' },
      h('h3', {}, t('suggestions.quickWins')),
      h('p', { class: 'muted' }, t('suggestions.quickWinsHint')),
      wins,
    ),
    h(
      'div',
      { class: 'card stack' },
      h('h3', {}, t('suggestions.summaryTitle')),
      h('p', { class: 'muted' }, t('suggestions.summaryHint')),
      h('p', { class: 'summary-box', id: 'tailored-summary' }, summary),
      h('div', {}, copy),
    ),
    h(
      'div',
      { class: 'card stack' },
      h('h3', {}, t('suggestions.missingTitle')),
      result.suggestions.missing.length ? miss : h('p', {}, t('suggestions.noMissing')),
    ),
  );
}
