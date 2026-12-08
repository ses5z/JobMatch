import { t, tOr } from '../i18n/index.js';

export const catName = (c) => t(`category.${c}`);
export const sectionName = (s) => t(`section.${s}`);
export const issueText = (i) => t(`issue.${i}`);
export const checkName = (id) => t(`ats.checkNames.${id}`);
export const statusName = (s) => t(`ats.${s}`);
export const STATUS_ICON = { pass: '✔', warn: '⚠', fail: '✖' };
export const RATING_ICON = { strong: '✔', ok: '◐', weak: '✖' };

const joinSections = (list) => list.map(sectionName).join(', ');

export function checkMessage(c) {
  const p = { ...c.params };
  if (Array.isArray(p.missing)) p.missing = joinSections(p.missing);
  if (c.id === 'contact' && c.status === 'fail') {
    p.missing = [!c.params.email && t('ats.missingEmail'), !c.params.phone && t('ats.missingPhone')]
      .filter(Boolean)
      .join(' + ');
  }
  return tOr(`check.${c.id}.${c.status}`, p, c.message);
}

export function placementText(where) {
  return where.map(sectionName).join(' / ');
}

export function quickWinText(w) {
  const p = { ...w.params };
  if (w.type === 'keyword') {
    p.where = p.where
      .split(' / ')
      .map((s) => sectionName(s))
      .join(' / ');
    p.gain = w.gain;
    return t('quick.keyword', p, w.text);
  }
  if (w.id === 'sections') p.missing = p.missing.split(', ').map(sectionName).join(', ');
  const key = w.id === 'bullets' ? 'bullets' : w.id;
  return t(`quick.${key}`, p, w.text);
}

export function hintText(kw) {
  const key =
    kw.category === 'tools' || kw.category === 'hard'
      ? 'hintTech'
      : kw.category === 'soft'
        ? 'hintSoft'
        : 'hintExp';
  return t(`suggestions.${key}`, { term: kw.term });
}

export function verdictKey(label) {
  return `score.${label}`;
}

export function ringColor(score) {
  if (score >= 70) return 'var(--good)';
  if (score >= 45) return 'var(--accent)';
  return 'var(--bad)';
}
