import { expect, test } from '@playwright/test'

test('the header navigation reaches the About page from home', async ({ page }) => {
  await page.goto('/')
  await page.locator('.site-nav a[href="#/about"]').click()
  await expect(page).toHaveURL(/#\/about$/)
  await expect(page.getByRole('heading', { level: 2 })).toBeVisible()
  await expect(page.locator('.about-page .about-card')).toHaveCount(5)
  await expect(page.locator('footer')).toHaveCount(0)
})

for (const lang of ['ar', 'en'] as const) {
  for (const width of [320, 375]) {
    for (const hash of ['', '#/about', '#/letters', '#/lesson/foundations']) {
      test(`no horizontal overflow at ${width}px (${lang}, ${hash || 'home'})`, async ({ page }) => {
        await page.setViewportSize({ width, height: 812 })
        await page.addInitScript((l) => localStorage.setItem('tajweed.locale', l), lang)
        await page.goto(`/${hash}`)
        await expect(page.locator('html')).toHaveAttribute('lang', lang)
        await expect(page.locator('.site-nav')).toBeVisible()
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        expect(overflow).toBeLessThanOrEqual(0)
      })
    }
  }
}

test('the About page shows the app version, and in a browser no "Check for updates" button', async ({ page }) => {
  await page.goto('/#/about')
  await expect(page.locator('.app-version')).toHaveText(/\d+\.\d+\.\d+/)
  await expect(page.locator('.check-updates')).toHaveCount(0)
})
