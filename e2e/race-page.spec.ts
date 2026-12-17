import { instant } from '@next/playwright';
import { expect, test } from '@playwright/test';

/*
 * A calendar card to a race page the build didn't render (only the latest race is built ahead).
 * The race pages' App Shell must commit on the click, its skeletons in place; the race itself is
 * per-URL and streams in after. See playwright.config.ts to run it
 */
test('a calendar card opens a race page that was not built ahead at once', async ({ page }) => {
  await page.goto('/races/2025');
  const card = page.getByRole('link', { name: /^Australian Grand Prix, Round 1,/ });
  await expect(card).toBeVisible();

  const heroHeading = page.getByRole('heading', { level: 1, name: 'Australian Grand Prix' });
  const classification = page.getByRole('region', { name: 'Classification' });

  await instant(page, async () => {
    await card.click();
    await expect(page).toHaveURL('/races/2025/australian');
    await expect(page.locator('section[aria-busy="true"]', { hasText: 'Podium' })).toBeVisible();
    await expect(
      page.locator('section[aria-busy="true"]', { hasText: 'Classification' })
    ).toBeVisible();
    // Request-time (below `navigation()`): held back until instant() releases the navigation
    await expect(classification).toHaveCount(0);
  });

  await expect(heroHeading).toBeVisible();
  // The table, not just the region: the error fallback is a region named Classification too
  await expect(classification.getByRole('table')).toBeVisible();
});
