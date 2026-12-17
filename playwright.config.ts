import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/*
 * The `instant()` e2e tests (npm run test:e2e). They check what a navigation shows before any
 * request-time data arrives, which needs a production build made with the testing API:
 *
 *   EXPOSE_TESTING_API=1 npm run build
 *   npm run test:e2e
 *
 * Local only: the build and the pages call OpenF1, which CI must not spend. Port 3002, so it
 * doesn't take `npm run dev`'s 3000
 */

/*
 * Without the testing API, instant() can't hold request-time content back reliably (it streams in
 * under the lock), so a test could pass just by asserting before the content lands. Refuse to run
 * against such a build rather than pass vacuously
 */
const assertTestingApiBuild = () => {
  // The config `next build` used, saved for `next start`
  const file = path.join(__dirname, '.next/required-server-files.json');
  const built = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  if (built?.config?.experimental?.exposeTestingApiInProductionBuild !== true) {
    throw new Error(
      'No production build with the testing API: run `EXPOSE_TESTING_API=1 npm run build` first.'
    );
  }
};
assertTestingApiBuild();

const PORT = 3002;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: 'e2e',
  // A race page this build didn't render fetches its race from OpenF1 on the first visit
  timeout: 120_000,
  // What streams in after instant() releases waits on that same fetch
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: baseURL,
    // `next start` reloads next.config: keep the testing API on, or initial loads aren't held
    env: { EXPOSE_TESTING_API: '1' },
    reuseExistingServer: false,
    timeout: 60_000
  }
});
