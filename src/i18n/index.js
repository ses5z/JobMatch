import en from './en.json';
import tr from './tr.json';

const DICTS = { en, tr };
let lang = 'en';

export const LANGS = Object.keys(DICTS);

function lookup(dict, key) {
  return key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), dict);
}

function fill(str, params) {
  return String(str).replace(/\{(\w+)\}/g, (_, k) =>
    params && k in params ? params[k] : `{${k}}`,
  );
}

/** Translate a key; falls back to English, then to `fallback`, then to the key. */
export function t(key, params, fallback) {
  const v = lookup(DICTS[lang], key) ?? lookup(DICTS.en, key);
  if (typeof v === 'string') return fill(v, params);
  return fallback !== undefined ? fallback : key;
}

/** Like t(), but only uses a translation when the current language has the key. */
export function tOr(key, params, fallback) {
  const v = lookup(DICTS[lang], key);
  return typeof v === 'string' ? fill(v, params) : fallback;
}

export function getLang() {
  return lang;
}

export function setLang(next) {
  lang = DICTS[next] ? next : 'en';
  document.documentElement.lang = lang;
  return lang;
}

export function detectLang(saved) {
  if (saved && DICTS[saved]) return saved;
  return (navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

/** Apply data-i18n, data-i18n-aria, data-i18n-placeholder, data-i18n-title attributes. */
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  for (const attr of ['aria-label', 'placeholder', 'title']) {
    root.querySelectorAll(`[data-i18n-${attr}]`).forEach((el) => {
      el.setAttribute(attr, t(el.getAttribute(`data-i18n-${attr}`)));
    });
  }
}
