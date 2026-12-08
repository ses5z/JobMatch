import './styles/main.css';
import { applyI18n, detectLang, getLang, setLang, t } from './i18n/index.js';
import { analyze, AnalysisError, formatReport } from './core/report.js';
import { SAMPLE_CV, SAMPLE_JOBS } from './data/samples.js';
import { readCvFile, ParseError } from './parsers/index.js';
import {
  addHistory,
  clearHistory,
  deleteHistory,
  getPref,
  loadHistory,
  setPref,
} from './storage.js';
import { $, clear, h, toast } from './ui/dom.js';
import { renderOverview } from './ui/overview.js';
import { renderKeywords } from './ui/keywords.js';
import { renderAts } from './ui/ats.js';
import { renderBullets } from './ui/bullets.js';
import { renderSuggestions } from './ui/suggestions.js';
import { renderCompare } from './ui/compare.js';
import { renderHistory } from './ui/history.js';
import { renderPrint } from './ui/print.js';
import { catName, checkMessage, checkName, quickWinText } from './ui/format.js';

const MAX_JOBS = 3;
const TABS = ['overview', 'keywords', 'ats', 'bullets', 'suggestions'];

const state = {
  cv: '',
  jobs: [''],
  entries: [],
  active: 0,
  tab: 'overview',
  lastCv: '',
};

/* ---------- theme & language ---------- */
function currentTheme() {
  const set = document.documentElement.dataset.theme;
  if (set === 'dark' || set === 'light') return set;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function paintThemeButton() {
  const dark = currentTheme() === 'dark';
  $('#theme-icon').textContent = dark ? '☀' : '☾';
  $('#theme-btn').setAttribute('aria-label', t(dark ? 'nav.themeLight' : 'nav.themeDark'));
}

function toggleTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  setPref('jm-theme', next);
  paintThemeButton();
}

function switchLang() {
  const next = getLang() === 'en' ? 'tr' : 'en';
  setLang(next);
  setPref('jm-lang', next);
  paintStatic();
  renderJobs();
  fillSamples();
  updateCounters();
  if (state.entries.length) renderResults();
  refreshHistory();
}

function paintStatic() {
  applyI18n();
  $('#lang-label').textContent = getLang() === 'en' ? 'TR' : 'EN';
  paintThemeButton();
  document.title =
    getLang() === 'tr'
      ? 'JobMatch – tarayıcında çalışan ATS tarzı CV analizi'
      : 'JobMatch – ATS-style CV analyzer that runs in your browser';
}

/* ---------- inputs ---------- */
function fillSamples() {
  const sel = $('#sample-select');
  const keep = sel.value;
  clear(sel);
  SAMPLE_JOBS.forEach((j) => sel.append(h('option', { value: j.id }, j.title)));
  if (keep) sel.value = keep;
}

function countText(text) {
  const words = (text.match(/\S+/g) ?? []).length;
  return `${t('input.chars', { n: text.length.toLocaleString() })} · ${t('input.words', { n: words.toLocaleString() })}`;
}

function updateCounters() {
  $('#cv-counter').textContent = countText(state.cv);
  document.querySelectorAll('[data-job-counter]').forEach((el) => {
    el.textContent = countText(state.jobs[Number(el.dataset.jobCounter)] ?? '');
  });
  $('#add-job').hidden = state.jobs.length >= MAX_JOBS;
  $('#compare-hint').hidden = state.jobs.length < 2;
}

function renderJobs() {
  const root = $('#jobs');
  clear(root);
  state.jobs.forEach((text, i) => {
    const id = `job-text-${i}`;
    const area = h('textarea', {
      id,
      rows: i === 0 ? 14 : 8,
      spellcheck: 'false',
      placeholder: t('input.jobPlaceholder'),
      oninput: (e) => {
        state.jobs[i] = e.target.value;
        updateCounters();
      },
    });
    area.value = text;
    root.append(
      h(
        'div',
        { class: 'job-item' },
        h(
          'div',
          { class: 'job-item-head' },
          h(
            'label',
            { for: id },
            state.jobs.length > 1 ? t('input.jobN', { n: i + 1 }) : t('input.jobTitle'),
          ),
          i > 0
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-small btn-ghost',
                  'aria-label': t('input.removeJob', { n: i + 1 }),
                  onclick: () => {
                    state.jobs.splice(i, 1);
                    renderJobs();
                    updateCounters();
                  },
                },
                '✖ ',
                t('input.clear'),
              )
            : null,
        ),
        area,
        h('p', { class: 'counter', 'data-job-counter': String(i), 'aria-live': 'polite' }),
      ),
    );
  });
  updateCounters();
}

function setCv(text) {
  state.cv = text;
  $('#cv-text').value = text;
  updateCounters();
}

function setStatus(msg, isError = false) {
  const el = $('#cv-status');
  el.textContent = msg;
  el.classList.toggle('is-error', isError);
}

let loadSeq = 0;

async function loadFile(file) {
  if (!file) return;
  const seq = ++loadSeq;
  setStatus(t('input.reading', { name: file.name }));
  try {
    const text = await readCvFile(file);
    if (seq !== loadSeq) return; // a newer file was chosen meanwhile
    setCv(text);
    setStatus(t('input.loaded', { name: file.name }));
  } catch (e) {
    if (seq !== loadSeq) return;
    const code = e instanceof ParseError ? e.code : 'parse';
    setStatus(t(`errors.${code}`), true);
  }
}

function loadExample() {
  setCv(SAMPLE_CV);
  const picked = SAMPLE_JOBS.findIndex((j) => j.id === $('#sample-select').value);
  const start = picked < 0 ? 0 : picked;
  state.jobs = state.jobs.map((_, i) => SAMPLE_JOBS[(start + i) % SAMPLE_JOBS.length].text);
  renderJobs();
  setStatus('');
  $('#form-error').textContent = '';
}

function bindInputs() {
  const cvText = $('#cv-text');
  cvText.addEventListener('input', () => {
    state.cv = cvText.value;
    updateCounters();
  });
  $('#cv-upload').addEventListener('click', () => $('#cv-file').click());
  $('#cv-file').addEventListener('change', (e) => {
    loadFile(e.target.files[0]);
    e.target.value = '';
  });
  $('#cv-clear').addEventListener('click', () => {
    setCv('');
    setStatus('');
  });
  const drop = $('#cv-drop');
  for (const ev of ['dragenter', 'dragover'])
    drop.addEventListener(ev, (e) => {
      e.preventDefault();
      drop.classList.add('is-over');
    });
  for (const ev of ['dragleave', 'drop'])
    drop.addEventListener(ev, (e) => {
      e.preventDefault();
      drop.classList.remove('is-over');
    });
  drop.addEventListener('drop', (e) => loadFile(e.dataTransfer?.files?.[0]));
  $('#example-btn').addEventListener('click', loadExample);
  $('#add-job').addEventListener('click', () => {
    if (state.jobs.length < MAX_JOBS) {
      state.jobs.push('');
      renderJobs();
      document.getElementById(`job-text-${state.jobs.length - 1}`)?.focus();
    }
  });
  $('#input-form').addEventListener('submit', (e) => {
    e.preventDefault();
    runAnalysis();
  });
}

/* ---------- analysis & results ---------- */
function validate() {
  if (!state.cv.trim()) return t('errors.emptyCv');
  for (let i = 0; i < state.jobs.length; i++) {
    if (!state.jobs[i].trim())
      return state.jobs.length === 1 ? t('errors.emptyJob') : t('errors.emptyJobN', { n: i + 1 });
  }
  return '';
}

function runAnalysis({ save = true } = {}) {
  const err = validate();
  $('#form-error').textContent = err;
  if (err) {
    (state.cv.trim() ? document.getElementById('job-text-0') : $('#cv-text'))?.focus();
    return;
  }
  try {
    state.entries = state.jobs.map((jobText, i) => {
      const result = analyze(state.cv, jobText);
      return { jobText, result, title: result.meta.title || t('input.jobN', { n: i + 1 }) };
    });
  } catch (e) {
    $('#form-error').textContent =
      e instanceof AnalysisError ? t('errors.emptyCv') : t('errors.generic');
    return;
  }
  state.lastCv = state.cv;
  state.active = 0;
  state.tab = 'overview';
  if (save) saveHistory();
  $('.hero').hidden = true;
  $('#input-view').hidden = true;
  $('#results-view').hidden = false;
  renderResults();
  $('#results-title').focus();
  window.scrollTo({ top: 0 });
}

function saveHistory() {
  addHistory({
    id: String(Date.now()),
    ts: Date.now(),
    title: state.entries[0].title,
    cv: state.cv,
    jobs: state.entries.map((e) => e.jobText),
    scores: state.entries.map((e) => e.result.overall),
  });
  refreshHistory();
}

function renderResults() {
  const root = $('#compare-root');
  clear(root);
  root.append(
    renderCompare(state.entries, state.active, (i) => {
      state.active = i;
      renderResults();
    }),
  );
  const list = $('#tablist');
  clear(list);
  TABS.forEach((id) => {
    const selected = id === state.tab;
    list.append(
      h(
        'button',
        {
          type: 'button',
          role: 'tab',
          class: 'tab',
          id: `tab-${id}`,
          'aria-selected': String(selected),
          'aria-controls': 'tab-panel',
          tabindex: selected ? '0' : '-1',
          'data-tab': id,
          onclick: () => selectTab(id),
        },
        t(`tabs.${id}`),
      ),
    );
  });
  renderPanel();
}

function renderPanel() {
  const entry = state.entries[state.active];
  const panels = $('#tab-panels');
  clear(panels);
  const body = {
    overview: () => renderOverview(entry.result),
    keywords: () => renderKeywords(entry.result, state.lastCv),
    ats: () => renderAts(entry.result),
    bullets: () => renderBullets(entry.result),
    suggestions: () => renderSuggestions(entry.result),
  }[state.tab]();
  const panel = h(
    'div',
    { role: 'tabpanel', id: 'tab-panel', 'aria-labelledby': `tab-${state.tab}`, tabindex: '0' },
    body,
  );
  panels.append(panel);
}

function selectTab(id, focus = false) {
  state.tab = id;
  renderResults();
  if (focus) $(`#tab-${id}`).focus();
}

function bindTabs() {
  $('#tablist').addEventListener('keydown', (e) => {
    const i = TABS.indexOf(state.tab);
    let next = null;
    if (e.key === 'ArrowRight') next = TABS[(i + 1) % TABS.length];
    else if (e.key === 'ArrowLeft') next = TABS[(i - 1 + TABS.length) % TABS.length];
    else if (e.key === 'Home') next = TABS[0];
    else if (e.key === 'End') next = TABS[TABS.length - 1];
    if (next) {
      e.preventDefault();
      selectTab(next, true);
    }
  });
  $('#back-btn').addEventListener('click', () => {
    $('#results-view').hidden = true;
    $('.hero').hidden = false;
    $('#input-view').hidden = false;
    window.scrollTo({ top: 0 });
    $('#cv-text').focus();
  });
  $('#copy-btn').addEventListener('click', async () => {
    const text = state.entries
      .map((e, i) =>
        formatReport(e.result, {
          title: `JobMatch – ${e.title || i + 1}`,
          labels: Object.fromEntries(
            [
              'job',
              'overall',
              'keywords',
              'matched',
              'missing',
              'ats',
              'quickWins',
              'weak',
              'summary',
              'noKeywords',
            ].map((k) => [k, t(`report.${k}`)]),
          ),
          checkText: (c) => `${checkName(c.id)}: ${checkMessage(c)}`,
          quickText: quickWinText,
          categoryName: catName,
          verdict: (l) => t(`score.${l}`),
        }),
      )
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      toast(t('results.copied'));
    } catch {
      toast(t('results.copyFailed'));
    }
  });
  $('#download-btn').addEventListener('click', () => {
    renderPrint($('#print-root'), state.entries);
    window.print();
  });
}

/* ---------- history ---------- */
function refreshHistory() {
  renderHistory($('#history-body'), loadHistory(), {
    onOpen: (e) => {
      state.cv = e.cv;
      state.jobs = [...e.jobs];
      $('#cv-text').value = e.cv;
      renderJobs();
      $('#history-dialog').close();
      runAnalysis({ save: false });
    },
    onDelete: (e) => {
      deleteHistory(e.id);
      refreshHistory();
      toast(t('history.deleted'));
      ($('#history-body button') ?? $('#history-title')).focus();
    },
    onClear: () => {
      clearHistory();
      refreshHistory();
    },
  });
}

function bindHistory() {
  const dlg = $('#history-dialog');
  $('#history-btn').addEventListener('click', () => {
    refreshHistory();
    dlg.showModal();
  });
  $('#history-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => e.target === dlg && dlg.close());
}

/* ---------- boot ---------- */
function init() {
  setLang(detectLang(getPref('jm-lang')));
  paintStatic();
  fillSamples();
  renderJobs();
  bindInputs();
  bindTabs();
  bindHistory();
  $('#theme-btn').addEventListener('click', toggleTheme);
  $('#lang-btn').addEventListener('click', switchLang);
  window
    .matchMedia?.('(prefers-color-scheme: dark)')
    .addEventListener?.('change', paintThemeButton);
  updateCounters();
}

init();
