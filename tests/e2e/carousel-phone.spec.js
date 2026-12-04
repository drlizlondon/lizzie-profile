import { test, expect } from '@playwright/test';

/* LP-18 gate: homepage carousel pictures must be readable on a phone (phone capture, not a shrunk desktop window). */

test.describe('phone 390x844', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('carousel shows the 390px capture at readable width, no sideways scroll', async ({ page }) => {
    await page.goto('/');
    await page.locator('#projects').scrollIntoViewIfNeeded();
    const img = page.locator('.carousel-slide:not(.carousel-final-slide)').first().locator('.carousel-visual-frame img:visible');
    await expect(img).toHaveCount(1);
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((el) => /** @type {HTMLImageElement} */ (el).naturalWidth)).toBe(390);
    const width = await img.evaluate((el) => el.getBoundingClientRect().width);
    expect(width).toBeGreaterThanOrEqual(175);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});

test.describe('desktop 1440x900', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('carousel keeps the 1600px screenshot on desktop', async ({ page }) => {
    await page.goto('/');
    await page.locator('#projects').scrollIntoViewIfNeeded();
    const img = page.locator('.carousel-slide:not(.carousel-final-slide)').first().locator('.carousel-visual-frame img:visible');
    await expect(img).toHaveCount(1);
    await expect.poll(() => img.evaluate((el) => /** @type {HTMLImageElement} */ (el).naturalWidth)).toBe(1600);
  });
});
