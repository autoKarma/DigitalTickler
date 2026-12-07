/**
 * Lighthouse on the built app, as a phone on a slow connection sees it (11.2, D-180).
 * Serves `dist/` with `vite preview`, runs Lighthouse's performance audit three times and
 * checks the median against the budgets. Run after `npm run build`. Lighthouse itself is
 * fetched on demand with npx (pinned), so it isn't in every install. The browser is
 * Playwright's Chromium. The median run's report is saved in `lighthouse/`.
 */
import { spawn, execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const LIGHTHOUSE = 'lighthouse@13.7.0';
const PORT = 4175;
const APP = `http://localhost:${String(PORT)}/`;
const RUNS = 3;
/** The plan's budget (11.2): score ≥ 90; time to interactive and blocking time in ms. */
const BUDGETS = { score: 90, interactive: 3500, totalBlockingTime: 300 };

const out = new URL('../lighthouse/', import.meta.url).pathname;
await mkdir(out, { recursive: true });

// Its own port, beside a preview the E2E tests may have running (hence --bypass-lock).
const vite = new URL('../node_modules/.bin/vite', import.meta.url).pathname;
const server = spawn(vite, ['preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], {
  stdio: ['ignore', 'ignore', 'inherit'],
});
try {
  await waitFor(APP);
  const runs = [];
  for (let i = 1; i <= RUNS; i += 1) {
    const path = `${out}run-${String(i)}.json`;
    execFileSync(
      'npx',
      [
        '--yes',
        LIGHTHOUSE,
        APP,
        '--only-categories=performance',
        '--chrome-flags=--headless=new --no-sandbox',
        '--output=json',
        `--output-path=${path}`,
        '--quiet',
      ],
      { stdio: 'inherit', env: { ...process.env, CHROME_PATH: chromium.executablePath() } },
    );
    const report = JSON.parse(await readFile(path, 'utf8'));
    runs.push({
      path,
      score: Math.round(report.categories.performance.score * 100),
      fcp: report.audits['first-contentful-paint'].numericValue,
      lcp: report.audits['largest-contentful-paint'].numericValue,
      interactive: report.audits.interactive.numericValue,
      totalBlockingTime: report.audits['total-blocking-time'].numericValue,
    });
  }
  runs.sort((a, b) => a.score - b.score);
  const median = runs[Math.floor(runs.length / 2)];
  await writeFile(`${out}median.json`, await readFile(median.path, 'utf8'));
  const ms = (n) => `${String(Math.round(n))} ms`;
  console.log(
    `Lighthouse (mobile, median of ${String(RUNS)}): score ${String(median.score)}, ` +
      `first paint ${ms(median.fcp)}, largest paint ${ms(median.lcp)}, ` +
      `interactive ${ms(median.interactive)}, blocking ${ms(median.totalBlockingTime)}`,
  );
  const problems = [
    median.score < BUDGETS.score && `score ${String(median.score)} < ${String(BUDGETS.score)}`,
    median.interactive > BUDGETS.interactive &&
      `interactive ${ms(median.interactive)} > ${ms(BUDGETS.interactive)}`,
    median.totalBlockingTime > BUDGETS.totalBlockingTime &&
      `blocking ${ms(median.totalBlockingTime)} > ${ms(BUDGETS.totalBlockingTime)}`,
  ].filter(Boolean);
  if (problems.length > 0) {
    console.error(`Over the performance budget (D-180): ${problems.join('; ')}`);
    process.exitCode = 1;
  }
} finally {
  server.kill();
}

async function waitFor(url) {
  for (let i = 0; i < 100; i += 1) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`The preview server didn't start at ${url}`);
}
