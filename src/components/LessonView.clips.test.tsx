import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ANIMATIONS } from '../animations'
import type { Clip } from '../animations/player/clip'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { LESSONS } from '../lessons'
import { showAllSteps } from '../test/steps'
import { LessonView } from './LessonView'

// Records which clip each player is given, by its registry id, so the test can count plays per id.
vi.mock('../animations/player/AnimationPlayer', () => ({
  AnimationPlayer: ({ clip }: { clip: Clip }) => {
    const id = Object.entries(ANIMATIONS).find(([, c]) => c === clip)?.[0]
    return <div data-clip={id} />
  },
}))

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const renderedClips = (lessonId: string) => {
  const lesson = LESSONS.find((l) => l.id === lessonId)!
  const { container } = render(
    <LocaleProvider>
      <LessonView lesson={lesson} />
    </LocaleProvider>,
  )
  showAllSteps(container)
  return Array.from(container.querySelectorAll('[data-clip]'), (el) => el.getAttribute('data-clip'))
}

// Every lesson, in both languages: a clip appears at most once, and each clip the lesson declares
// (its own or a section's) appears exactly once.
describe.each(['ar', 'en'] as const)('lesson clips (%s)', (locale) => {
  beforeEach(() => {
    localStorage.setItem('tajweed.locale', locale)
  })

  it.each(LESSONS.map((l) => [l.id] as const))('renders each clip of lesson %s once', (id) => {
    const lesson = LESSONS.find((l) => l.id === id)!
    const clips = renderedClips(id)
    expect(new Set(clips).size).toBe(clips.length)

    const declared = [lesson.animation, ...lesson.sections.map((s) => s.animation)].filter(Boolean)
    expect([...clips].sort()).toEqual([...new Set(declared)].sort())
  })
})
