import { expect, test } from '@playwright/test'
import { allExamples, LESSONS } from '../src/lessons'
import { showAllSteps } from './steps'

// Iterates LESSONS so a newly added lesson is covered automatically.
test.describe('tajweed rule coloring', () => {
  for (const lesson of LESSONS) {
    test(`${lesson.id} examples render colored rule spans`, async ({ page }) => {
      await page.goto(`/#/lesson/${lesson.id}`)
      await showAllSteps(page, lesson)
      // Scoped to example cards: quizzes and other sections may render Quran text too.
      const quranBlocks = page.locator('.example .quran')
      await expect(quranBlocks).toHaveCount(allExamples(lesson).length)

      // A lesson without focus rules (e.g. makharij) has no legend, and shows its examples
      // uncolored unless their section colors its own rules.
      if (lesson.focusRules.length === 0) await expect(page.locator('.legend')).toHaveCount(0)

      for (const [i, example] of allExamples(lesson).entries()) {
        const block = quranBlocks.nth(i)
        // An example naming its word (meantWord) shows that word on the band. Its shown words may hold no
        // colored rule: 39:7 has none, since silah is not read there (OtherMaddLesson.test.tsx checks 25:69's color).
        if (example.meantWord !== undefined) {
          await expect(block.locator('.recited-word')).toHaveCount(1)
          continue
        }
        const section = lesson.sections.find((s) => s.examples?.includes(example))
        if ((section?.highlight ?? lesson.focusRules).length === 0) {
          await expect(block.locator('span[title]')).toHaveCount(0)
          continue
        }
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
        // An excerpt cut before the ayah's end shows no ayah number (TajweedText).
        const number = block.locator('.ayah-number')
        if ((await number.count()) > 0) await expect(number).toHaveCSS('font-family', font)
      }
    })
  }
})
