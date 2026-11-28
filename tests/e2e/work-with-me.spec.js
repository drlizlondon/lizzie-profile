import { test, expect } from '@playwright/test';

// G6 / A2: with the flag off, submit makes zero network requests; an empty required theme blocks submit.
test('work-with-me form blocks empty theme and sends nothing', async ({ page }) => {
  const posts = [];
  page.on('request', (r) => { if (r.method() !== 'GET') posts.push(r.url()); });
  await page.goto('/work-with-me.html');
  await page.getByRole('button', { name: 'Not open yet' }).click();
  await expect(page.locator('[data-wwm-status]')).toHaveText('Please pick the closest theme.');
  await page.getByLabel('Automate my business').check();
  await page.getByRole('button', { name: 'Not open yet' }).click();
  await expect(page.locator('[data-wwm-status]')).toContainText('Nothing has been sent');
  expect(posts).toEqual([]);
});
