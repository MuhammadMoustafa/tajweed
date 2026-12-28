import type { Page } from '@playwright/test'

/** Marks a lesson learned as a passed quiz would (src/progress.ts storage), and reloads so the app reads it. */
export async function markLearned(page: Page, id: string): Promise<void> {
  await page.evaluate((lesson) => {
    const stored = JSON.parse(localStorage.getItem('tajweed.progress') ?? '[]') as string[]
    localStorage.setItem('tajweed.progress', JSON.stringify([...new Set([...stored, lesson])]))
  }, id)
  await page.reload()
}
