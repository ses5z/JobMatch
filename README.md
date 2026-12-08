# JobMatch

**ATS-style CV analyzer: paste your CV and a job posting, get a match score, missing keywords, ATS checks and fixes for weak bullet points. 100% in your browser.**

[![CI](https://github.com/ses5z/JobMatch/actions/workflows/ci.yml/badge.svg)](https://github.com/ses5z/JobMatch/actions/workflows/ci.yml)
[![Deploy](https://github.com/ses5z/JobMatch/actions/workflows/deploy.yml/badge.svg)](https://github.com/ses5z/JobMatch/actions/workflows/deploy.yml)
[![Tests](https://img.shields.io/badge/tests-174%20passing-brightgreen)](#testing)
[![Coverage](https://img.shields.io/badge/core%20coverage-99%25-brightgreen)](#testing)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Live demo](https://img.shields.io/badge/live-demo-b83a05)](https://ses5z.github.io/JobMatch/)

**Live demo: <https://ses5z.github.io/JobMatch/>**

![JobMatch demo](docs/demo.gif)

| Light                                              | Dark                                             |
| -------------------------------------------------- | ------------------------------------------------ |
| ![Input view, light theme](docs/desktop-light.png) | ![Input view, dark theme](docs/desktop-dark.png) |
| ![Results, light theme](docs/results-light.png)    | ![Results, dark theme](docs/results-dark.png)    |

| ATS check                            | Compare mode                      | Mobile                                  |
| ------------------------------------ | --------------------------------- | --------------------------------------- |
| ![ATS check tab](docs/ats-check.png) | ![Compare mode](docs/compare.png) | ![Mobile view](docs/mobile-results.png) |

## Why I built this

Most job applications are filtered by an Applicant Tracking System before a human reads them, and a generic CV rarely mentions the exact words a posting uses. Tailoring a CV by hand is slow and easy to get wrong. JobMatch shows, in seconds, which keywords a posting wants, which ones your CV is missing, whether the CV is ATS-friendly, and which bullet points to rewrite. It needs no account, no API key and no server, so a CV never has to leave the browser.

## Features

- **Two inputs**: paste text, upload **PDF** (pdf.js) or **DOCX** (mammoth.js), or drag and drop a file onto the CV box.
- **Examples**: a fictional CV and three job postings (Marketing Analyst, Junior Data Analyst, Product Manager Intern).
- **Match score** (0-100) with sub-scores for Hard skills, Soft skills, Tools and Experience keywords, plus a "How is this calculated?" box.
- **Keyword engine**: stemming, 1-3 word phrases, section-aware weighting and a built-in dictionary of 340+ skills with synonyms (JS = JavaScript, MS Excel = Excel, PM = project management).
- **ATS checks** (pass / warning / fail): contact details, key sections, length, date consistency, measurable results, pronouns, repeated verbs, Flesch readability.
- **Bullet-point coach**: scores every bullet and suggests stronger verbs (150+ in a categorized list) and a "add a number" template.
- **Suggestions**: missing keywords by importance with where to add them, a fill-in-the-blanks tailored summary and the top 5 quick wins with estimated point gains.
- **Highlighted CV**: matched keywords in green, weak bullets in yellow, click for an explanation.
- **Compare mode**: one CV against up to 3 postings, side by side.
- **History**: the last 10 analyses in `localStorage` (the app works without storage and the History panel just says it is unavailable).
- **Export**: copy the report or save it as PDF via the print dialog.
- **English and Turkish interface**, light/dark theme (follows the system, manual toggle), keyboard accessible, ARIA labelled, respects `prefers-reduced-motion`, fully usable on mobile.

> Analysis works for **English** CVs and job postings. The interface is available in English and Turkish.

## How it works

```mermaid
flowchart LR
  A[CV text / PDF / DOCX] --> P[parsers]
  J[Job posting text] --> K
  P --> N[tokenize + stem]
  N --> M[match keywords]
  J --> K[extract + weight keywords]
  K --> M
  M --> S[scoring]
  N --> SEC[sections]
  SEC --> B[bullet analysis]
  SEC --> C[ATS checks]
  B --> R[report]
  C --> R
  S --> R
  R --> UI[tabs, charts, export]
```

All analysis lives in `src/core` as pure functions with no DOM access.

### Keyword weighting

1. The posting is split into lines and each line is classified as **required** (under "Requirements", "Must have"...), **preferred** ("Nice to have", "Bonus", "a plus"...) or **general**. Cues inside a line apply only to their own sentence or clause. In the CV, skills preceded by a negator ("never used X", "no experience with X", "without X") are not counted as matches.
2. Text is tokenized, lower-cased and stemmed with a small suffix stripper, so "managed", "managing" and "management" share one stem. Special tokens (`C++`, `C#`, `Node.js`, `CI/CD`, `A/B`) survive tokenization.
3. A greedy longest-match scan finds dictionary skills, including aliases and abbreviations. Frequent non-dictionary phrases (1-3 words, after dropping stop words) are added as extra keywords.
4. Each keyword weight is `section multiplier x repetition factor x source factor`:
   - section: required **2.0**, general **1.0**, preferred **0.5**
   - repetition: `1 + 0.25 x min(count - 1, 4)`
   - source: dictionary **1.0**, phrases found by frequency only **0.6**

### Score formula

For each category, `sub-score = matched weight / total weight x 100`. The overall score is the weighted average of the categories that appear in the posting:

```
overall = sum(w_c x score_c) / sum(w_c)      w: hard 0.35, tools 0.25, soft 0.15, experience 0.25
```

Quick-win estimates re-run this formula with one more keyword matched.

### ATS checks

| Check              | Pass                      | Warning                    | Fail                                    |
| ------------------ | ------------------------- | -------------------------- | --------------------------------------- |
| Contact            | email + phone + LinkedIn  | no LinkedIn                | no email or phone                       |
| Key sections       | all found                 | summary / projects missing | experience, education or skills missing |
| Length             | 300-1000 words            | 150-299 or 1001-1400       | under 150 or over 1400                  |
| Dates              | one consistent format     | mixed or missing           | n/a                                     |
| Measurable results | 40%+ bullets with numbers | 20-39%                     | under 20%                               |
| Pronouns           | 0-2                       | 3-6                        | 7+                                      |
| Repeated verbs     | no opener used 3+ times   | 3-4 times                  | 5+ times                                |
| Readability        | Flesch 30-90              | 15-29 or over 90           | under 15                                |

### Bullet scoring

A bullet scores up to 100: strong action verb (35) + number or result (35) + length (20 for 8-30 words, 10 for 6-7 or 31-40 words) + no first-person pronoun (10). Years ("in 2022") and product names ("S3", "B2B") do not count as numbers. 70+ is strong, 45-69 okay and below 45 weak.

## Tech stack

Vite, vanilla JavaScript (ES modules), pdf.js, mammoth.js. Tooling: Vitest, Playwright, ESLint, Prettier, GitHub Actions, GitHub Pages. No framework, no backend, no analytics.

## Run locally

```bash
git clone https://github.com/ses5z/JobMatch.git
cd JobMatch
npm install
npm run dev          # http://localhost:5173/JobMatch/
```

## Testing

```bash
npm test                      # unit tests (Vitest)
npm run test:coverage         # coverage report for src/core
npx playwright install chromium
npm run test:e2e              # end-to-end tests (builds and serves the app)
BASE_URL=https://ses5z.github.io/JobMatch/ npx playwright test   # against the live site
node scripts/lighthouse.mjs   # Lighthouse on the preview build
npm run lint
```

- 151 unit tests, line coverage of `src/core` is above 99%.
- 23 end-to-end tests: example flow, PDF / DOCX / TXT upload, tabs and keyboard, theme, language, history, compare mode, copy / print, disabled storage, mobile layout, no console errors.
- Lighthouse (preview build): Performance 96 (mobile) / 100 (desktop), Accessibility 100, Best Practices 100, SEO 100.

## Project structure

```
src/
  main.js              app bootstrap and wiring
  core/                pure analysis logic (no DOM)
    tokenize.js  keywords.js  skills-dictionary.js  verbs.js
    scoring.js   bullets.js   sections.js  ats-checks.js  report.js
  parsers/             pdf.js, docx.js, txt.js (lazy loaded)
  ui/                  render functions and components
  i18n/                en.json, tr.json
  data/samples.js      fictional example CV and postings
  storage.js           localStorage helpers (history, preferences) that fail silently
  styles/              CSS with design tokens
tests/
  unit/  e2e/  fixtures/   (fixtures are fictional)
scripts/               fixtures, screenshots, Lighthouse
public/                favicon and og-image
docs/                  screenshots and demo GIF
```

## Privacy

Everything runs in your browser. CV and posting text, uploaded files and results are never sent anywhere: there is no server, no API key and no analytics, and the page loads no third-party scripts or fonts. History is stored only in your browser's `localStorage` and can be deleted from the History panel. All sample data is fictional.

## Roadmap

- Language-specific dictionaries and stop words (Turkish, German, Spanish) so analysis is not English-only
- OCR fallback for scanned PDFs
- Skills-gap learning links and CV-versus-posting diff view
- Export to JSON / Markdown, import of a LinkedIn profile text
- Optional on-device embeddings for fuzzy semantic matching
- More ATS rules (tables, columns, headers and footers detection)

## License

[MIT](LICENSE) © 2026 Yusuf Cem Yılmaz

## Design decisions

Decisions I made without asking, because the build ran unattended:

- **Own stemmer instead of a library.** A ~40-line suffix stripper (`tokenize.js`) keeps dependencies minimal and covers "managed / managing / management / manager". It is less precise than Porter, but both sides of a comparison use the same stems.
- **English-only analysis.** The dictionary, stop words and verb lists are English. The Turkish translation covers the interface only, and the page says so.
- **Check messages.** The core returns English messages. The UI translates them with `check.<id>.<status>` keys in `tr.json` and falls back to the English message.
- **Non-dictionary phrases count 60%** and only appear when repeated (single words 3+ times, phrases 2+ times) to avoid noisy keywords.
- **"Experience keywords"** combines a dictionary category (business and experience terms) with those frequent non-dictionary phrases.
- **Tailored summary only claims matched skills.** Missing skills appear only in the "Eager to bring..." sentence, so the draft does not encourage lying.
- **PDF export uses the browser print dialog** ("Save as PDF") on a print-only report. It avoids a PDF-generation dependency.
- **pdf.js and mammoth are lazy-loaded** so the first page load stays small (Lighthouse performance 96+). The pdf.js worker is only fetched when a PDF is uploaded.
- **Lighthouse ran on Playwright's Chromium.** No Chrome was installed, so `scripts/lighthouse.mjs` starts Playwright's Chromium and calls Lighthouse through `npx` (nothing added to `dependencies`).
- **Git identity.** Commits use the GitHub `noreply` address so no personal email is stored in the repository.
- **Demo GIF** is 640 px wide at 8 fps to stay under 2 MB. The raw Playwright `.webm` is not committed.
- **No external fonts.** A system font stack keeps the page private and fast.
