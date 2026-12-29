// Smoke tests for the redesigned static site. Run: npx playwright test --project=chromium
const { test, expect } = require('@playwright/test');

const pages = [
  '/index.html', '/services.html', '/about.html', '/appointments.html', '/contact.html', '/faq.html',
  '/privacypolicy.html', '/conditions/', '/conditions/back-pain.html', '/conditions/plantar-fasciitis.html',
  '/blog/', '/blog/back-pain-explained/',
];

test.describe('Every page', () => {
  for (const url of pages) {
    test(`${url} has header, one h1, footer and no console errors`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.route(/google\.com|maps\.google|jsdelivr/, (r) => r.abort());
      await page.goto(url);
      await expect(page.locator('header.header .logo img')).toBeVisible();
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('footer.footer')).toBeVisible();
      await expect(page.locator('.header-actions .btn-primary, .nav-mobile-only .btn-primary').first()).toHaveAttribute('href', /appointments\.html$/);
      expect(errors).toEqual([]);
    });
  }
});

test('internal links resolve', async ({ page, request }) => {
  const seen = new Set();
  for (const url of pages) {
    await page.goto(url);
    const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.href));
    for (const h of hrefs) {
      const u = new URL(h);
      if (u.origin !== 'http://localhost:8080') continue;
      const clean = u.origin + u.pathname;
      if (seen.has(clean)) continue;
      seen.add(clean);
      const res = await request.get(clean);
      expect(res.status(), clean).toBe(200);
    }
  }
});

test('home page has no testimonials or old Teamup calendar', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('.testimonial')).toHaveCount(0);
  await expect(page.locator('iframe[src*="teamup"]')).toHaveCount(0);
  await expect(page.locator('link[href*="font-awesome"]')).toHaveCount(0);
});

test('service rows expand and collapse', async ({ page }) => {
  await page.goto('/services.html');
  const card = page.locator('.service-card').first();
  await card.locator('.service-header').click();
  await expect(card).toHaveClass(/expanded/);
  await expect(card.locator('.service-details')).toBeVisible();
  await card.locator('.service-header').click();
  await expect(card).not.toHaveClass(/expanded/);
});

test('services.html#home-visits opens that service', async ({ page }) => {
  await page.goto('/services.html#home-visits');
  await expect(page.locator('#home-visits')).toHaveClass(/expanded/);
});

test('FAQ accordion opens', async ({ page }) => {
  await page.goto('/faq.html');
  const item = page.locator('.accordion').first();
  await item.locator('.accordion-header').click();
  await expect(item).toHaveClass(/active/);
  await expect(item.locator('.accordion-header')).toHaveAttribute('aria-expanded', 'true');
});

test('booking wizard is on the appointments page', async ({ page }) => {
  await page.route(/jsdelivr/, (r) => r.abort());
  await page.goto('/appointments.html');
  await expect(page.locator('form[data-booking-wizard] .wizard-step[data-step="1"]')).toBeVisible();
});

test.describe('Mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('menu opens below the logo and closes with Escape', async ({ page }) => {
    await page.goto('/index.html');
    const toggle = page.locator('.mobile-menu-toggle');
    await toggle.click();
    await expect(page.locator('.nav-menu')).toHaveClass(/active/);
    await expect(page.locator('header .logo img')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Services' }).first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.nav-menu')).not.toHaveClass(/active/);
  });

  test('sticky booking bar replaces the floating WhatsApp button', async ({ page }) => {
    await page.goto('/index.html');
    await expect(page.locator('.mobile-cta .btn-primary')).toBeVisible();
    await expect(page.locator('.whatsapp-float')).toBeHidden();
  });

  for (const url of pages) {
    test(`${url} has no sideways scroll`, async ({ page }) => {
      await page.goto(url);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
