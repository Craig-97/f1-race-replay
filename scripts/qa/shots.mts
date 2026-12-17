/*
 * Screenshots for visual QA and pull requests. Reads a shot list and saves a PNG per shot, plus a
 * report.json with console errors and any sideways overflow (the app must fit 375px).
 *
 *   npm run shots -- docs/specs/<slug>/shots.json
 *
 * Runs against `npm run dev` on port 3000 by default; set "baseUrl" for `npm run start` or a
 * Vercel preview URL.
 *
 * Shot list:
 * {
 *   "out": "docs/specs/<slug>/screenshots",
 *   "shots": [
 *     { "name": "replay-mobile", "path": "/races/2025/abu-dhabi/replay", "viewport": "mobile",
 *       "fullPage": true, "motion": false, "ready": "role=button[name='Play']",
 *       "steps": [{ "click": "role=button[name='Play']" }, { "wait": 1500 }] }
 *   ]
 * }
 * Each shot waits for the page's load event and for its skeletons (`aria-busy="true"`) to go, then
 * for `ready`, a selector that shows the page has its data, if given (up to 90 s, for a replay
 * timeline building cold). Not for the network to go quiet: the replay page never does. A
 * replay shot sets "ready" to the Play button, which appears once the timeline has loaded.
 * Steps: click, hover, fill (with value), press (a key), wait (a selector or milliseconds).
 * Selectors are Playwright selectors, e.g. "role=button[name='Play']" or "text=Lap 12".
 * Shots run with prefers-reduced-motion unless "motion": true, so animated UI lands in its final
 * state; set it for shots that must show motion mid-flight (a playing replay, say).
 */
import fs from 'node:fs';
import path from 'node:path';
import { Browser, BrowserContextOptions, chromium, Page } from 'playwright';

type Step =
  | { click: string }
  | { hover: string }
  | { fill: string; value: string }
  | { press: string }
  | { wait: string | number };

interface Shot {
  name: string;
  path: string;
  viewport?: 'desktop' | 'mobile' | { width: number; height: number };
  fullPage?: boolean;
  motion?: boolean;
  /* A selector to wait for before the steps, once the skeletons have gone */
  ready?: string;
  steps?: Step[];
}

interface ShotList {
  out: string;
  baseUrl?: string;
  shots: Shot[];
}

interface ShotResult {
  name: string;
  file?: string;
  consoleErrors: string[];
  overflowPx: number;
  error?: string;
}

const VIEWPORTS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  // iPhone SE, the narrowest screen the app supports
  mobile: {
    viewport: { width: 375, height: 667 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  }
} satisfies Record<string, BrowserContextOptions>;

// A replay timeline building cold takes ~20 s, longer when OpenF1 is busy
const READY_TIMEOUT_MS = 90_000;

const listPath = process.argv[2];
if (!listPath) {
  console.error('Usage: npm run shots -- <shots.json>');
  process.exit(1);
}

const list: ShotList = JSON.parse(fs.readFileSync(listPath, 'utf8'));
const baseUrl = list.baseUrl ?? 'http://localhost:3000';
const outDir = path.resolve(list.out);
fs.mkdirSync(outDir, { recursive: true });

const contextOptions = (shot: Shot): BrowserContextOptions => {
  const size = shot.viewport ?? 'desktop';
  return {
    ...(typeof size === 'string' ? VIEWPORTS[size] : { viewport: size }),
    colorScheme: 'dark',
    reducedMotion: shot.motion ? 'no-preference' : 'reduce'
  };
};

const runStep = async (page: Page, step: Step) => {
  if ('click' in step) await page.locator(step.click).first().click();
  else if ('hover' in step) await page.locator(step.hover).first().hover();
  else if ('fill' in step) await page.locator(step.fill).first().fill(step.value);
  else if ('press' in step) await page.keyboard.press(step.press);
  else if (typeof step.wait === 'number') await page.waitForTimeout(step.wait);
  else await page.locator(step.wait).first().waitFor();
};

const shoot = async (browser: Browser, shot: Shot) => {
  const result: ShotResult = { name: shot.name, consoleErrors: [], overflowPx: 0 };
  const context = await browser.newContext(contextOptions(shot));
  const page = await context.newPage();
  page.on('console', message => {
    if (message.type() === 'error') result.consoleErrors.push(message.text());
  });
  page.on('pageerror', error => result.consoleErrors.push(error.message));

  try {
    await page.goto(new URL(shot.path, baseUrl).toString(), { waitUntil: 'load' });
    // first() resolves again on each check, so this waits until no skeleton is left
    await page
      .locator('[aria-busy="true"]')
      .first()
      .waitFor({ state: 'detached', timeout: READY_TIMEOUT_MS });
    if (shot.ready) {
      await page.locator(shot.ready).first().waitFor({ timeout: READY_TIMEOUT_MS });
    }
    for (const step of shot.steps ?? []) {
      await runStep(page, step);
    }
    // Let fonts, images and any settle-in finish
    await page.waitForTimeout(400);
    result.overflowPx = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    result.file = path.join(outDir, `${shot.name}.png`);
    await page.screenshot({ path: result.file, fullPage: shot.fullPage });
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
  } finally {
    await context.close();
  }
  return result;
};

const browser = await chromium.launch();
const results: ShotResult[] = [];
try {
  for (const shot of list.shots) {
    results.push(await shoot(browser, shot));
  }
} finally {
  await browser.close();
}

fs.writeFileSync(path.join(outDir, 'report.json'), `${JSON.stringify(results, null, 2)}\n`);
for (const r of results) {
  const notes = [
    r.error && `FAILED: ${r.error}`,
    r.overflowPx > 0 && `overflows sideways by ${r.overflowPx}px`,
    r.consoleErrors.length > 0 && `${r.consoleErrors.length} console error(s)`
  ].filter(Boolean);
  console.log(`${r.name}: ${notes.length ? notes.join('; ') : 'ok'}`);
}
process.exit(results.some(r => r.error) ? 1 : 0);
