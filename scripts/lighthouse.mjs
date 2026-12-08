// Runs Lighthouse (desktop + mobile) against a URL using Playwright's Chromium.
// Usage: node scripts/lighthouse.mjs [url]   (uses npx, nothing is added to dependencies)
import { chromium } from '@playwright/test';
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2] ?? 'http://localhost:4173/JobMatch/';
const port = 9333;
const chrome = spawn(
  chromium.executablePath(),
  [
    `--remote-debugging-port=${port}`,
    '--headless=new',
    '--no-sandbox',
    '--user-data-dir=' + join(tmpdir(), 'lh-profile'),
    'about:blank',
  ],
  { stdio: 'ignore' },
);
await new Promise((r) => setTimeout(r, 3000));
let failed = false;
for (const preset of ['mobile', 'desktop']) {
  const out = join(tmpdir(), `lh-${preset}.json`);
  const args = [
    '-y',
    'lighthouse',
    url,
    `--port=${port}`,
    '--output=json',
    `--output-path=${out}`,
    '--quiet',
  ];
  if (preset === 'desktop') args.push('--preset=desktop');
  spawnSync('npx', args, { stdio: 'inherit' });
  const r = JSON.parse(readFileSync(out, 'utf8'));
  const scores = Object.fromEntries(
    Object.entries(r.categories).map(([k, v]) => [k, Math.round(v.score * 100)]),
  );
  console.log(preset, JSON.stringify(scores));
  if (Object.values(scores).some((s) => s < 90)) {
    failed = true;
    for (const a of Object.values(r.audits))
      if (
        a.score !== null &&
        a.score < 0.9 &&
        !['informative', 'notApplicable', 'manual'].includes(a.scoreDisplayMode)
      )
        console.log('  -', a.id, a.score, a.displayValue ?? '');
  }
}
chrome.kill();
process.exit(failed ? 1 : 0);
