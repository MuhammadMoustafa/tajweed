import { expect, test } from '@playwright/test'
import { allExamples, LESSONS } from '../src/lessons'

// Iterates LESSONS so a newly added lesson is covered automatically.
test.describe('tajweed rule coloring', () => {
  for (const lesson of LESSONS) {
    test(`${lesson.id} examples render colored rule spans`, async ({ page }) => {
      await page.goto(`/#/lesson/${lesson.id}`)
      // Scoped to example cards: quizzes and other sections may render Quran text too.
      const quranBlocks = page.locator('.example .quran')
      await expect(quranBlocks).toHaveCount(allExamples(lesson).length)

      // A lesson without focus rules (e.g. makharij) shows its examples uncolored and no legend.
      if (lesson.focusRules.length === 0) {
        await expect(page.locator('.example .quran span[title]')).toHaveCount(0)
        await expect(page.locator('.legend')).toHaveCount(0)
        return
      }

      for (let i = 0; i < allExamples(lesson).length; i++) {
        const block = quranBlocks.nth(i)
        const ruleSpan = block.locator('span[title]').first()
        // Attached, not visible: a span holding only the small alif written on the letter before it
        // has no box of its own, though its mark is painted.
        await expect(ruleSpan).toBeAttached()
        await expect(block).toBeVisible()
        const style = await ruleSpan.getAttribute('style')
        expect(style).toMatch(/color:\s*var\(--tj-[\w-]+\)/)
        // In the mushaf font like the text around it, not the Arabic interface font.
        const font = await block.evaluate((el) => getComputedStyle(el).fontFamily)
        await expect(ruleSpan).toHaveCSS('font-family', font)
        await expect(block.locator('.ayah-number')).toHaveCSS('font-family', font)
      }
    })
  }
})
