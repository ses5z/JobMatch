import { h, clear } from './dom.js';
import { t } from '../i18n/index.js';
import {
  catName,
  checkMessage,
  checkName,
  quickWinText,
  STATUS_ICON,
  statusName,
} from './format.js';
import { CATEGORIES } from '../core/skills-dictionary.js';

/** Fill the print-only block with a clean report, then the browser's "Save as PDF" does the rest. */
export function renderPrint(root, entries) {
  clear(root);
  root.append(h('h1', {}, t('results.printTitle')), h('p', {}, new Date().toLocaleDateString()));
  const fmtList = (items) => h('ul', {}, ...items.map((i) => h('li', {}, i)));
  entries.forEach((e, i) => {
    const r = e.result;
    root.append(
      h(
        'h2',
        {},
        `${e.title || t('compare.posting', { n: i + 1 })} — ${r.overall}/100 (${t(`score.${r.label}`)})`,
      ),
    );
    root.append(
      fmtList(
        CATEGORIES.filter((c) => r.scores.categories[c].score != null).map(
          (c) => `${catName(c)}: ${Math.round(r.scores.categories[c].score)}%`,
        ),
      ),
    );
    root.append(
      h(
        'p',
        {},
        h('strong', {}, `${t('keywords.matched')}: `),
        r.keywords.matched.map((k) => k.term).join(', ') || '—',
      ),
    );
    root.append(
      h(
        'p',
        {},
        h('strong', {}, `${t('keywords.missing')}: `),
        r.keywords.missing.map((k) => k.term).join(', ') || '—',
      ),
    );
    root.append(h('h2', {}, t('ats.title')));
    root.append(
      fmtList(
        r.checks.map(
          (c) =>
            `${STATUS_ICON[c.status]} ${checkName(c.id)} (${statusName(c.status)}): ${checkMessage(c)}`,
        ),
      ),
    );
    root.append(h('h2', {}, t('suggestions.quickWins')));
    root.append(h('ol', {}, ...r.quickWins.map((w) => h('li', {}, quickWinText(w)))));
    root.append(
      h('h2', {}, t('suggestions.summaryTitle')),
      h('p', {}, r.suggestions.tailoredSummary),
    );
    const weak = r.bullets.filter((b) => b.rating === 'weak');
    if (weak.length) {
      root.append(h('h2', {}, t('bullets.title')));
      root.append(fmtList(weak.map((b) => `${b.text} → ${b.suggestion?.template ?? ''}`)));
    }
  });
}
