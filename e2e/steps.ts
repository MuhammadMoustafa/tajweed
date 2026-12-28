import type { Page } from '@playwright/test'
import type { Lesson } from '../src/lessons/types'

/** Presses a stepped lesson's Next button until every step is shown; does nothing on other lessons. */
export async function showAllSteps(page: Page, lesson: Lesson) {
  if (!lesson.stepped) return
  for (let i = 1; i < lesson.sections.length; i++) await page.locator('.step-next button').click()
}
