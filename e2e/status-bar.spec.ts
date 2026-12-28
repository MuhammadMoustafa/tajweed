import { expect, test } from '@playwright/test'
import { LESSONS } from '../src/lessons'

// Edge to edge on Android (Capacitor sets --safe-area-inset-top on the root element): scrolled
// content must not show under the status bar. Geometry only: the fixed strip (body::before) covers
// the top inset in the header colour, in both themes; no screenshot is compared.
const INSET_PX = 40
const lesson = LESSONS[0]

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`status bar strip (${colorScheme})`, () => {
    test.use({ colorScheme })

    test('covers the top inset while a lesson is scrolled', async ({ page }) => {
      // A phone-sized viewport, as on the device, so the lesson is taller than the screen.
      await page.setViewportSize({ width: 390, height: 700 })
      await page.goto(`/#/lesson/${lesson.id}`)
      await expect(page.locator('.app-header')).toBeVisible()
      await page.evaluate((px) => {
        document.documentElement.style.setProperty('--safe-area-inset-top', `${px}px`)
      }, INSET_PX)

      // The header's top padding clears the inset (0.75rem + inset).
      const headerPadding = await page
        .locator('.app-header')
        .evaluate((el) => parseFloat(getComputedStyle(el).paddingTop))
      expect(headerPadding).toBe(12 + INSET_PX)

      // Scroll the lesson so its text runs under the top of the screen.
      // Wait for the lesson's content (the page is taller than the screen), then scroll it.
      await page.waitForFunction(() => document.documentElement.scrollHeight > window.innerHeight + 300)
      await page.evaluate((y) => window.scrollTo(0, y), 300)
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
      const contentUnderStrip = await page.evaluate((px) => {
        return Array.from(document.querySelectorAll('p, h2, h3'))
          .some((el) => {
            const r = el.getBoundingClientRect()
            return r.top < px && r.bottom > 0
          })
      }, INSET_PX)
      expect(contentUnderStrip).toBe(true)

      const strip = await page.evaluate(() => {
        const cs = getComputedStyle(document.body, '::before')
        return {
          content: cs.content,
          position: cs.position,
          top: cs.top,
          height: cs.height,
          width: cs.width,
          background: cs.backgroundColor,
          pointerEvents: cs.pointerEvents,
          headerBackground: getComputedStyle(document.querySelector('.app-header')!).backgroundColor,
          viewportWidth: window.innerWidth,
        }
      })
      expect(strip.content).not.toBe('none')
      expect(strip.position).toBe('fixed')
      expect(strip.top).toBe('0px')
      expect(strip.height).toBe(`${INSET_PX}px`)
      expect(parseFloat(strip.width)).toBe(strip.viewportWidth)
      expect(strip.background).toBe(strip.headerBackground)
      expect(strip.pointerEvents).toBe('none')
    })

    test('is absent where the inset is 0 (desktop browser)', async ({ page }) => {
      await page.goto(`/#/lesson/${lesson.id}`)
      await expect(page.locator('.app-header')).toBeVisible()
      const height = await page.evaluate(() => getComputedStyle(document.body, '::before').height)
      expect(height).toBe('0px')
    })
  })
}
