import { h, reducedMotion } from './dom.js';
import { ringColor } from './format.js';
import { t } from '../i18n/index.js';

const R = 96;
const C = 2 * Math.PI * R;

/** Animated circular score gauge. */
export function scoreRing(score) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 220 220');
  svg.setAttribute('aria-hidden', 'true');
  const mk = (cls) => {
    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', '110');
    c.setAttribute('cy', '110');
    c.setAttribute('r', String(R));
    c.setAttribute('fill', 'none');
    c.setAttribute('stroke-width', '18');
    c.setAttribute('class', cls);
    return c;
  };
  const track = mk('ring-track');
  const fill = mk('ring-fill');
  fill.setAttribute('stroke-dasharray', String(C));
  fill.setAttribute('stroke-dashoffset', String(C));
  svg.append(track, fill);
  const num = h('span', { class: 'ring-number' }, reducedMotion() ? String(score) : '0');
  const root = h(
    'div',
    {
      class: 'ring',
      role: 'img',
      'aria-label': `${t('score.overall')}: ${score} ${t('score.outOf')}`,
      style: `--ring-color:${ringColor(score)}`,
    },
    svg,
    h(
      'div',
      { class: 'ring-label', 'aria-hidden': 'true' },
      num,
      h('span', { class: 'ring-sub' }, t('score.outOf')),
    ),
  );
  const target = C * (1 - score / 100);
  const run = () => {
    fill.setAttribute('stroke-dashoffset', String(target));
    if (reducedMotion()) return;
    const start = performance.now();
    const dur = 1100;
    const tick = (now) => {
      const k = Math.min(1, (now - start) / dur);
      num.textContent = String(Math.round(score * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if (reducedMotion()) {
    fill.setAttribute('stroke-dashoffset', String(target));
    fill.style.transition = 'none';
  } else requestAnimationFrame(() => requestAnimationFrame(run));
  return root;
}

/** Horizontal bar with value; score null = category not in posting. */
export function barRow(label, score, note) {
  const fill = h('span', {
    style: `--bar-color:${score == null ? 'transparent' : ringColor(score)}`,
  });
  const bar = h(
    'div',
    {
      class: 'bar',
      role: 'progressbar',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': score ?? 0,
      'aria-label': label,
    },
    fill,
  );
  requestAnimationFrame(() => requestAnimationFrame(() => (fill.style.width = `${score ?? 0}%`)));
  return h(
    'div',
    { class: 'bar-row' },
    h(
      'div',
      { class: 'bar-head' },
      h('span', {}, label),
      h('span', { class: 'num' }, score == null ? '—' : `${Math.round(score)}%`),
    ),
    bar,
    note ? h('span', { class: 'bar-note' }, note) : null,
  );
}
