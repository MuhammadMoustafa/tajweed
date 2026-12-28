import { expect, test } from '@playwright/test'
import { ui } from '../src/i18n/ui'
import { REVIEW_LENGTH } from '../src/quiz/draw'

for (const lang of ['ar', 'en'] as const) {
  test.describe(`full review (${lang})`, () => {
    test.use({ locale: lang === 'ar' ? 'ar-EG' : 'en-US' })

    test('opens from the home card, scores an attempt and links the lessons to go over', async ({ page }) => {
      await page.goto('/')
      await expect(page.locator('.review-card h3')).toHaveText(ui.reviewTitle[lang])
      await page.locator('.review-start').click()
      await expect(page).toHaveURL(/#\/review$/)
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(ui.reviewTitle[lang])
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
      await expect(page.locator('.site-nav [aria-current="page"]')).toHaveText(ui.lessons[lang])

      const questions = page.locator('.quiz-question')
      await expect(questions).toHaveCount(REVIEW_LENGTH)
      await expect(page.getByRole('radio', { name: ui.reviewLearned[lang] })).toBeDisabled()

      for (const question of await questions.all()) {
        const kind = await question.getAttribute('data-kind')
        await question.locator(kind === 'tap' ? '.tap' : '.quiz-option').first().click()
      }
      await page.locator('.quiz-actions button').click()
      await expect(page.locator('.quiz-score')).toBeVisible()
      // One tapped letter and the first option never get all fifteen right.
      const topic = page.locator('.review-topics a').first()
      const href = await topic.getAttribute('href')
      await topic.click()
      await expect(page).toHaveURL(new RegExp(`${href}$`))
    })
  })
}
