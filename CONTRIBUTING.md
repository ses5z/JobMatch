# Contributing to JobMatch

Thanks for your interest! JobMatch is a small, dependency-light project. Contributions that keep it that way are very welcome.

## Ground rules

- **Privacy first.** No network calls with user data, no analytics, no servers. Everything runs in the browser.
- **Keep `src/core` pure.** Analysis code must not touch the DOM so it stays easy to test.
- **Minimal dependencies.** Please discuss in an issue before adding a runtime dependency.
- **Fictional data only.** Sample CVs, fixtures and screenshots must never contain real personal information.

## Setup

```bash
git clone https://github.com/ses5z/JobMatch.git
cd JobMatch
npm install
npx playwright install chromium
npm run dev
```

## Before you open a pull request

```bash
npm run lint            # ESLint + Prettier check
npm test                # unit tests (Vitest)
npm run test:coverage   # coverage must stay >= 85% lines for src/core
npm run test:e2e        # end-to-end tests (Playwright)
```

- Add or update unit tests for any change in `src/core`.
- Add an e2e test for user-visible behaviour.
- Add new UI strings to **both** `src/i18n/en.json` and `src/i18n/tr.json`.
- Format with `npm run format`.

## Commit messages

We use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `refactor:`, `perf:`.
Keep commits small and focused.

## Ideas that fit well

- Better synonym coverage in `src/core/skills-dictionary.js`
- More ATS checks in `src/core/ats-checks.js`
- Additional interface languages (analysis stays English unless you add language-specific dictionaries and stop words)
- Accessibility improvements

## Reporting bugs

Use the bug report template and **do not paste real CV content**. A short fictional snippet that reproduces the problem is perfect.
