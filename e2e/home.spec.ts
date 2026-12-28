import { expect, test, type Locator, type Page } from '@playwright/test'
import { LESSONS } from '../src/lessons'
import { UNITS } from '../src/lessons/units'
import { markLearned } from './learned'

// Iterates LESSONS so a newly added lesson is covered automatically.
test.describe('home page', () => {
  test('in a browser, never asks GitHub for updates or shows the update banner', async ({ page }) => {
    const apiCalls: string[] = []
    page.on('request', (request) => {
      if (request.url().includes('api.github.com')) apiCalls.push(request.url())
    })
    await page.goto('/')
    await expect(page.locator('.lesson-unit').first()).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(apiCalls).toEqual([])
    await expect(page.locator('.update-banner')).toHaveCount(0)
  })

  for (const lesson of LESSONS) {
    test(`links to and opens "${lesson.id}"`, async ({ page }) => {
      await page.goto('/')
      const link = page.locator(`.lesson-card-main[href="#/lesson/${lesson.id}"]`)
      // Only the unit holding the next lesson starts open: open this lesson's unit first.
      const unit = page.locator(`.lesson-unit[data-unit="${lesson.unit}"] details`)
      if ((await unit.getAttribute('open')) === null) await unit.locator('summary').click()
      await expect(link).toBeVisible()

      await link.click()
      await expect(page).toHaveURL(new RegExp(`#/lesson/${lesson.id}$`))

      const lang = await page.locator('html').getAttribute('lang')
      const expectedTitle = lesson.title[lang === 'ar' ? 'ar' : 'en']
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(expectedTitle)
    })
  }
})

// Each unit (src/lessons/units.ts) is a collapsible group: a summary with its number and title, and its lessons' links nested under it.
test.describe('home page units', () => {
  for (const [unitId, unit] of Object.entries(UNITS)) {
    test(`shows the "${unitId}" unit heading with its chapters under it`, async ({ page }) => {
      await page.goto('/')
      const lang = (await page.locator('html').getAttribute('lang')) === 'ar' ? 'ar' : 'en'
      const group = page.locator(`.lesson-unit[data-unit="${unitId}"]`)
      await expect(group.locator('summary .lesson-unit-title')).toHaveText(unit.title[lang])
      await group.locator('summary').click() // whatever its start state, one click toggles it
      const open = (await group.locator('details').getAttribute('open')) !== null
      await expect(group.locator('.lesson-card-main').first()).toBeVisible({ visible: open })
      const chapters = LESSONS.filter((l) => l.unit === unitId)
      await expect(group.locator('.lesson-card-main')).toHaveCount(chapters.length)
      for (const [i, chapter] of chapters.entries()) {
        await expect(group.locator('.lesson-card-main').nth(i)).toHaveAttribute('href', `#/lesson/${chapter.id}`)
      }
    })
  }
})

// Only the next lesson's card is framed gold and has a filled button; a unit header has no frame and shows a progress line.
test.describe('home page next lesson and unit progress', () => {
  const [first, second] = LESSONS
  const cardFor = (page: Page, id: string) =>
    page.locator('.lesson-card', { has: page.locator(`a[href="#/lesson/${id}"]`) })
  const styleOf = (target: Locator, property: 'backgroundColor' | 'borderTopColor') =>
    target.evaluate((el, name) => getComputedStyle(el)[name], property)
  const TRANSPARENT = 'rgba(0, 0, 0, 0)'

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`fills only the next lesson's button, in the next gold (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await page.goto('/')
      const frameGold = colorScheme === 'light' ? 'rgb(168, 120, 0)' : 'rgb(255, 194, 51)'
      const fillGold = 'rgb(255, 194, 51)'
      const next = cardFor(page, first.id)
      expect(await styleOf(next, 'borderTopColor')).toBe(frameGold)
      // The unit holding the next lesson is not framed: only its Next badge marks it.
      expect(await page.locator(`.lesson-unit[data-unit="${first.unit}"] summary`).evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('0px')
      expect(await styleOf(page.locator(`.lesson-unit[data-unit="${first.unit}"] summary .card-badge.next`), 'backgroundColor')).toBe(fillGold)
      expect(await styleOf(next.locator('.card-badge.next'), 'backgroundColor')).toBe(fillGold)
      expect(await styleOf(page.locator('.state-swatch.is-next'), 'backgroundColor')).toBe(fillGold)
      expect(await styleOf(next.locator('.lesson-card-action'), 'backgroundColor')).toBe(fillGold)
      expect(await styleOf(page.locator('.continue-lesson'), 'backgroundColor')).toBe(fillGold)
      const other = cardFor(page, second.id)
      expect(await styleOf(other.locator('.lesson-card-action'), 'backgroundColor')).toBe(TRANSPARENT)
      for (const quiz of await page.locator('.lesson-card-quiz-link').all()) {
        expect(await styleOf(quiz, 'backgroundColor')).toBe(TRANSPARENT)
      }
    })
  }

  for (const lang of ['en', 'ar'] as const) {
    test(`shows the unit's progress line from the inline start at 375px (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 800 })
      await page.addInitScript((value) => localStorage.setItem('tajweed.locale', value), lang)
      await page.goto(`/#/lesson/${first.id}`)
      await markLearned(page, first.id)
      await page.goto('/')
      await expect(page.locator('.continue-lesson')).toHaveAttribute('href', `#/lesson/${second.id}`)
      const unit = page.locator(`.lesson-unit[data-unit="${first.unit}"]`)
      const bar = unit.getByRole('progressbar', { name: UNITS[first.unit!].title[lang] })
      await expect(bar).toHaveAttribute('aria-valuenow', '1')
      // The success green (--success-text, light theme), a solid line 5px high.
      expect(await styleOf(bar.locator('.lesson-unit-bar-fill'), 'backgroundColor')).toBe('rgb(20, 108, 46)')
      const track = (await bar.boundingBox())!
      const fill = (await bar.locator('.lesson-unit-bar-fill').boundingBox())!
      expect(fill.height).toBeCloseTo(5, 0)
      expect(fill.width).toBeGreaterThan(0)
      expect(fill.width).toBeLessThan(track.width)
      expect(lang === 'ar' ? track.x + track.width - (fill.x + fill.width) : fill.x - track.x).toBeCloseTo(0, 0)
      // Readable with the unit open or closed: the header never overflows the narrow screen.
      for (let i = 0; i < 2; i++) {
        await expect(unit.locator('summary .lesson-unit-progress')).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
        await unit.locator('summary').click()
      }
    })
  }
})
