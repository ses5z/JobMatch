import { h, clear } from './dom.js';
import { t } from '../i18n/index.js';
import { storageAvailable } from '../storage.js';

export function renderHistory(body, list, { onOpen, onDelete, onClear }) {
  clear(body);
  if (!storageAvailable()) {
    body.append(h('p', { class: 'muted' }, t('history.storageOff')));
    return;
  }
  if (!list.length) {
    body.append(h('p', { class: 'muted' }, t('history.empty')));
    return;
  }
  const ul = h('ul', { class: 'hist-list' });
  for (const e of list) {
    ul.append(
      h(
        'li',
        { class: 'hist-item' },
        h('strong', {}, t('history.entry', { title: e.title, score: e.scores[0] })),
        h(
          'span',
          { class: 'bar-note' },
          `${new Date(e.ts).toLocaleString()} · ${t('history.postings', { n: e.jobs.length })}${e.scores.length > 1 ? ' · ' + e.scores.join(' / ') : ''}`,
        ),
        h(
          'div',
          { class: 'row' },
          h(
            'button',
            { type: 'button', class: 'btn btn-small btn-accent', onclick: () => onOpen(e) },
            t('history.open'),
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-small',
              'aria-label': `${t('history.delete')}: ${e.title}`,
              onclick: () => onDelete(e),
            },
            t('history.delete'),
          ),
        ),
      ),
    );
  }
  body.append(
    ul,
    h(
      'p',
      {},
      h(
        'button',
        { type: 'button', class: 'btn btn-small btn-ghost', onclick: onClear },
        t('history.clear'),
      ),
    ),
  );
}
