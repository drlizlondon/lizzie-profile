import { test, expect } from '@playwright/test';

/* LP-09 gate: the homepage case studies and contact form must stay usable at phone width (390x844).
   Guards against the squashed-label, tiny-screenshot and sideways-scroll layout the founder reported. */

test.use({ viewport: { width: 390, height: 844 } });

test('case studies stack cleanly on a phone', async ({ page }) => {
  await page.goto('/');
  await page.locator('#projects').scrollIntoViewIfNeeded();
  const slideCount = await page.locator('.carousel-slide:not(.carousel-final-slide)').count();
  expect(slideCount).toBeGreaterThan(0);

  for (let index = 0; index < slideCount; index += 1) {
    if (index > 0) await page.locator('[data-carousel-next]').click();
    await page.waitForTimeout(500);
    const slide = page.locator('.carousel-slide:not(.carousel-final-slide)').nth(index);
    await expect(slide).toHaveAttribute('aria-hidden', 'false');

    const metrics = await slide.evaluate((el) => {
      const lineHeightOf = (node) => {
        const style = getComputedStyle(node);
        const parsed = parseFloat(style.lineHeight);
        return Number.isNaN(parsed) ? parseFloat(style.fontSize) * 1.2 : parsed;
      };
      const labels = [...el.querySelectorAll('.project-reasoning dt')].map((dt) => ({
        text: dt.textContent, height: dt.getBoundingClientRect().height, lineHeight: lineHeightOf(dt),
      }));
      const texts = [...el.querySelectorAll('.project-reasoning dd')].map((dd) => dd.getBoundingClientRect().width);
      const images = [...el.querySelectorAll('.carousel-visual-frame img')].filter((img) => img.getBoundingClientRect().width > 0).map((img) => img.getBoundingClientRect().width);
      return { labels, texts, images };
    });

    for (const label of metrics.labels) {
      expect(label.height, `label "${label.text}" on slide ${index + 1} wraps`).toBeLessThan(label.lineHeight * 1.6);
    }
    for (const width of metrics.texts) expect(width, `text column on slide ${index + 1}`).toBeGreaterThanOrEqual(280);
    for (const width of metrics.images) expect(width, `screenshot on slide ${index + 1}`).toBeGreaterThanOrEqual(175);
  }

  const overflow = await page.evaluate(() => {
    const limit = window.innerWidth;
    const scrolls = document.documentElement.scrollWidth > limit;
    const wide = [...document.querySelectorAll('#projects .project-reasoning, #projects .project-reasoning *, #projects .carousel-product-stage, #projects .carousel-visual-frame, #projects h2, #projects h3')]
      .filter((node) => node.closest('.carousel-slide[aria-hidden="true"]') === null)
      .filter((node) => node.getBoundingClientRect().width > limit + 0.5)
      .map((node) => node.tagName + '.' + node.className);
    return { scrolls, wide };
  });
  expect(overflow.scrolls, 'page scrolls sideways').toBe(false);
  expect(overflow.wide).toEqual([]);
});

test('contact form has a category select with the five options', async ({ page }) => {
  await page.goto('/');
  const select = page.locator('form[data-contact-form] select[name="category"]');
  await expect(select).toHaveCount(1);
  const options = await select.locator('option').evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim()));
  expect(options).toEqual(['Choose one', 'Automate my business', 'Health tech / healthcare', 'Content creation with AI', 'Other']);
  await expect(select).toHaveAttribute('required', '');
});
