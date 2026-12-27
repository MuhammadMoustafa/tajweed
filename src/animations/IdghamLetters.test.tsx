import { render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { idghamMithlayn, idghamMutajanisayn, idghamMutaqaribayn } from './IdghamLetters'
import { MOUTH_GUIDE } from './mouth/guide'
import type { Clip } from './player/clip'

afterEach(() => localStorage.clear())

const renderStep = (clip: Clip, index: number, progress: number) =>
  render(<LocaleProvider>{clip.steps[index].render(progress)}</LocaleProvider>)

const lit = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-lit="true"]')].map((el) => el.getAttribute('data-region')).sort()

// One clip per kind (L18). Mithlayn and mutajanisayn letters share a place (one "where" step);
// mutaqaribayn are made at different places, so the lam and the ra each get their own step.
describe.each([
  ['mithlayn', idghamMithlayn, 3, ['lip-lower', 'lip-upper']],
  ['mutajanisayn', idghamMutajanisayn, 3, ['teeth-upper', 'tongue-tip']],
  ['mutaqaribayn', idghamMutaqaribayn, 4, ['gums', 'tongue-tip']],
] as const)('%s clip (src/animations/IdghamLetters.tsx)', (_name, clip, steps, secondLit) => {
  it(`has ${steps} labelled, captioned steps in both languages`, () => {
    expect(clip.steps).toHaveLength(steps)
    for (const step of clip.steps) {
      for (const text of [step.label, step.caption]) {
        expect(text?.ar.trim()).not.toBe('')
        expect(text?.en.trim()).not.toBe('')
      }
    }
  })

  it('shows both letters at the start and only the doubled letter at its end frame', () => {
    const start = renderStep(clip, 0, 0).container
    expect(start.querySelector('[data-part="first"]')).not.toBeNull()
    expect(start.querySelector('[data-part="second"]')).not.toBeNull()
    expect(start.querySelector('[data-part="result"]')).toBeNull()
    const merge = clip.steps.length - 2
    const mid = renderStep(clip, merge, 0.5).container
    expect(mid.querySelector('[data-part="first"]')?.getAttribute('x')).toBe('150')
    const end = renderStep(clip, merge, 1).container
    expect(end.querySelector('[data-part="first"]')?.getAttribute('opacity')).toBe('0')
    expect(end.querySelector('[data-part="result"]')?.getAttribute('opacity')).toBe('1')
  })

  it('lights the second letter’s place on the mouth diagram while they merge', () => {
    expect(lit(renderStep(clip, clip.steps.length - 2, 1).container)).toEqual(secondLit)
  })
})

describe('the roof view in the idgham clips', () => {
  it('writes each letter under its own picture, the merging one colored', () => {
    const under = (clip: Clip) =>
      [...renderStep(clip, clip.steps.length - 2, 0).container.querySelectorAll('.roof-picture')].map((picture) =>
        [...picture.querySelectorAll('.roof-letters span')].map((el) => el.textContent + (el.hasAttribute('data-colored') ? '*' : '')),
      )
    expect(under(idghamMutaqaribayn)).toEqual([['ر'], ['ل*']])
    expect(under(idghamMutajanisayn)).toEqual([['د*', 'ت']])
  })

  const pictures = (container: HTMLElement) =>
    [...container.querySelectorAll<HTMLElement>('.roof-picture')].map((el) => ({
      letter: el.querySelector('.roof-diagram')!.getAttribute('data-roof'),
      opacity: el.style.opacity,
      hidden: el.style.visibility === 'hidden',
    }))

  it('is absent from the lips’ clip, which has no guide either', () => {
    expect(renderStep(idghamMithlayn, 0, 1).container.querySelector('.roof-diagram')).toBeNull()
    expect(idghamMithlayn.guide).toBeUndefined()
  })

  it('shows one picture for dal and ta, made at one place, through every step', () => {
    expect(idghamMutajanisayn.guide).toBe(MOUTH_GUIDE)
    idghamMutajanisayn.steps.forEach((_, i) => {
      expect(pictures(renderStep(idghamMutajanisayn, i, 1).container)).toEqual([{ letter: 'ط', opacity: '', hidden: false }])
    })
  })

  it('shows lam’s and ra’s pictures, ra on the left, and fades lam’s as it merges', () => {
    expect(idghamMutaqaribayn.guide).toBe(MOUTH_GUIDE)
    const at = (step: number, progress: number) => pictures(renderStep(idghamMutaqaribayn, step, progress).container)
    const ra = { letter: 'ر', opacity: '', hidden: false }
    const lam = (opacity: string) => ({ letter: 'ل', opacity, hidden: false })
    // Lam alone first: ra's column is kept, unseen.
    expect(at(0, 1)).toEqual([{ ...ra, hidden: true }, lam('1')])
    expect(at(1, 1)).toEqual([ra, lam('1')])
    expect(at(2, 0)).toEqual([ra, lam('1')])
    expect(at(2, 1)).toEqual([ra, lam('0.3')])
    expect(at(3, 1)).toEqual([ra, lam('0.3')])
  })

  it('writes each place name and letter once per frame', () => {
    const { container } = renderStep(idghamMutaqaribayn, 2, 1)
    expect(container.querySelectorAll('figcaption')).toHaveLength(1)
    const labels = [...container.querySelectorAll('[data-label]')].map((el) => el.getAttribute('data-label'))
    expect(new Set(labels).size).toBe(labels.length)
    expect(container.querySelectorAll('[data-part="first"]')).toHaveLength(1)
    expect(container.querySelectorAll('[data-part="second"]')).toHaveLength(1)
  })
})
