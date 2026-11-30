import { test, expect } from '@playwright/test';

/* LP-10 / LP-11 gate (LP-11 adds the seven case-study pages): one header and menu on every page, Blog in the menu, 44px tap targets,
   a focus loop inside the open menu, and a footer that stacks on phones. */

const CASE_STUDIES = ['bumpnotes', 'aurelle', 'result-doctor', 'mission-control', 'common-ground', 'big-picture-planner', 'mybishbash']
  .map((name) => `/projects/${name}.html`);
const PAGES = ['/', '/blog.html', '/privacy.html', ...CASE_STUDIES];
const SIZES = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
];

for (const size of SIZES) {
  test.describe(`menu at ${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    for (const path of PAGES) {
      test(`${path}: toggle, Blog link, 44px targets, focus loop, Escape`, async ({ page }) => {
        await page.goto(path);
        const toggle = page.locator('.nav-toggle');
        await expect(toggle).toBeVisible();
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');

        const links = page.locator('#site-nav a');
        const labels = await links.allTextContents();
        expect(labels).toEqual(['Home', 'About', 'Projects', 'Blog', 'Free Resources', 'Contact']);
        await expect(page.locator('#site-nav a', { hasText: 'Blog' })).toHaveAttribute('href', '/blog');

        await page.waitForTimeout(500);
        const heights = await links.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
        for (const h of heights) expect(h).toBeGreaterThanOrEqual(44);

        // focus moves to the first menu link
        await expect(links.first()).toBeFocused();

        // Tab from the last link stays inside the menu
        await links.last().focus();
        await page.keyboard.press('Tab');
        const inside = await page.evaluate(() => {
          const a = document.activeElement;
          return !!a && (a.closest('#site-nav') !== null || a.classList.contains('nav-toggle'));
        });
        expect(inside).toBe(true);

        // Shift+Tab from the toggle (first stop) wraps to the last link, never out of the menu
        await toggle.focus();
        await page.keyboard.press('Shift+Tab');
        const insideBack = await page.evaluate(() => {
          const a = document.activeElement;
          return !!a && (a.closest('#site-nav') !== null || a.classList.contains('nav-toggle'));
        });
        expect(insideBack).toBe(true);

        await page.keyboard.press('Escape');
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(toggle).toBeFocused();
      });
    }

    test('/blog.html marks Blog as the current page', async ({ page }) => {
      await page.goto('/blog.html');
      await expect(page.locator('#site-nav a[aria-current="page"]')).toHaveText('Blog');
    });

    test('a menu link on /blog.html reaches the homepage projects section', async ({ page }) => {
      await page.goto('/blog.html');
      await page.locator('.nav-toggle').click();
      await page.locator('#site-nav a', { hasText: 'Projects' }).click();
      await expect(page).toHaveURL(/\/#projects$/);
    });
  });
}

test.describe('case studies on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  for (const path of CASE_STUDIES) {
    test(`${path}: no sideways scroll, Contact reaches the homepage contact section`, async ({ page }) => {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
      await page.locator('.nav-toggle').click();
      await page.locator('#site-nav a', { hasText: 'Contact' }).click();
      await expect(page).toHaveURL(/\/#contact$/);
    });
  }
});

test.describe('footer on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const path of PAGES.filter((p) => !CASE_STUDIES.includes(p))) {
    test(`${path}: footer stacks, labels do not wrap, no sideways scroll`, async ({ page }) => {
      await page.goto(path);
      const result = await page.evaluate(() => {
        const footer = document.querySelector('footer');
        const lh = (el) => {
          const cs = getComputedStyle(el);
          const n = parseFloat(cs.lineHeight);
          return Number.isNaN(n) ? parseFloat(cs.fontSize) * 1.2 : n;
        };
        const links = [...footer.querySelectorAll('nav a')].map((a) => ({
          text: a.textContent, ratio: a.getBoundingClientRect().height / lh(a),
        }));
        const brand = footer.querySelector('.masthead').getBoundingClientRect();
        const nav = footer.querySelector('nav').getBoundingClientRect();
        const copy = footer.querySelector('p').getBoundingClientRect();
        return {
          links,
          stacked: nav.top >= brand.bottom - 1 && copy.top >= nav.bottom - 1,
          hscroll: document.documentElement.scrollWidth > window.innerWidth,
        };
      });
      for (const l of result.links) expect(l.ratio, `${l.text} wraps`).toBeLessThan(1.6);
      expect(result.stacked).toBe(true);
      expect(result.hscroll).toBe(false);
    });
  }
});
