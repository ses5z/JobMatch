import { h } from './dom.js';
import { checkMessage, checkName, sectionName, statusName, STATUS_ICON } from './format.js';
import { t } from '../i18n/index.js';
import { REQUIRED_SECTIONS } from '../core/sections.js';

export function renderAts(result) {
  const list = h('ul', { class: 'checks' });
  for (const c of result.checks) {
    list.append(
      h(
        'li',
        { class: `check check-${c.status}` },
        h('span', { class: 'icon', 'aria-hidden': 'true' }, STATUS_ICON[c.status]),
        h(
          'div',
          {},
          h('strong', {}, checkName(c.id)),
          h('span', { class: 'state' }, statusName(c.status)),
        ),
        h('p', {}, checkMessage(c)),
      ),
    );
  }
  const pills = h('ul', { class: 'section-pills' });
  for (const s of REQUIRED_SECTIONS) {
    const found = result.sections.found.includes(s);
    pills.append(
      h(
        'li',
        { class: `chip ${found ? 'chip-good' : 'chip-bad'}` },
        h('span', { 'aria-hidden': 'true' }, found ? '✔' : '✖'),
        sectionName(s),
        h('small', {}, `· ${t(found ? 'ats.sectionFound' : 'ats.sectionMissing')}`),
      ),
    );
  }
  const s = result.checkSummary;
  return h(
    'div',
    { class: 'tabpanel' },
    h(
      'div',
      { class: 'card stack' },
      h('h3', {}, t('ats.title')),
      h('p', { class: 'muted' }, t('ats.summary', s)),
      list,
    ),
    h('div', { class: 'card stack' }, h('h3', {}, t('ats.sectionsTitle')), pills),
  );
}
