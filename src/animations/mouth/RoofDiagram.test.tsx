import { render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LocaleProvider } from '../../i18n/LocaleProvider'
import type { ArabicLetter } from '../../tajweed/letters'
import { MOUTH_GUIDE } from './guide'
import { MAKHARIJ, makharijOf, makhrajOfLetter } from './makharij'
import { RoofDiagram, RoofViews } from './RoofDiagram'
import { ROOF_MIDLINE, ROOF_VIEW, type RoofContact } from './roof'

afterEach(() => localStorage.clear())

const TONGUE = makharijOf('lisan')
const roofOf = (letter: ArabicLetter): RoofContact => makhrajOfLetter(letter).roof!

/** The bounding box of a shape's points (M, C, L and Z only, so the numbers alternate x, y). */
function box(d: string) {
  const numbers = d.match(/-?\d+(\.\d+)?/g)!.map(Number)
  const xs = numbers.filter((_, i) => i % 2 === 0)
  const ys = numbers.filter((_, i) => i % 2 === 1)
  return { left: Math.min(...xs), right: Math.max(...xs), front: Math.min(...ys), back: Math.max(...ys) }
}
const touchBox = (letter: ArabicLetter) => box(roofOf(letter).touch!)

/** The letters of the tongue's makharij, grouped by the place they share. */
const GROUPS: ArabicLetter[][] = [['ق'], ['ك'], ['ج', 'ش', 'ي'], ['ض'], ['ل'], ['ن'], ['ر'], ['ط', 'د', 'ت'], ['ص', 'ز', 'س'], ['ظ', 'ذ', 'ث']]

describe('the roof contact of each tongue letter (mouth/makharij.ts)', () => {
  it('exists for the tongue’s makharij and no other', () => {
    for (const m of MAKHARIJ) expect(m.roof !== undefined, m.name.en).toBe(m.area === 'lisan')
  })

  it('is shared by letters of one place and differs between places', () => {
    for (const group of GROUPS) for (const letter of group) expect(roofOf(letter)).toBe(roofOf(group[0]))
    expect(new Set(GROUPS.map((g) => JSON.stringify(roofOf(g[0])))).size).toBe(GROUPS.length)
  })

  it('lies inside the picture', () => {
    for (const { name, roof } of TONGUE) {
      for (const d of [roof!.touch, roof!.lesser, roof!.gap]) {
        if (!d) continue
        const { left, right, front, back } = box(d)
        expect(left, name.en).toBeGreaterThanOrEqual(ROOF_VIEW.x)
        expect(right, name.en).toBeLessThanOrEqual(ROOF_VIEW.x + ROOF_VIEW.width)
        expect(front, name.en).toBeGreaterThanOrEqual(0)
        expect(back, name.en).toBeLessThanOrEqual(ROOF_VIEW.height)
      }
    }
  })

  it('runs front to back: tooth edges, roots, lam, noon, ra, middle, kaf, qaf', () => {
    const fronts = (['ث', 'ت', 'ل', 'ن', 'ر', 'ج', 'ك', 'ق'] as const).map((l) => touchBox(l).front)
    expect(fronts).toEqual([...fronts].sort((a, b) => a - b))
    expect(new Set(fronts).size).toBe(fronts.length)
    // Qaf is wholly behind kaf, and kaf wholly behind the middle of the tongue.
    expect(touchBox('ق').front).toBeGreaterThan(touchBox('ك').back)
    expect(touchBox('ك').front).toBeGreaterThan(touchBox('ج').back)
    // Ra is further in than noon, and reaches further back.
    expect(touchBox('ر').back).toBeGreaterThan(touchBox('ن').back)
  })

  it('makes lam a wide arc down the sides, and noon a small spot at the tip', () => {
    const width = (l: ArabicLetter) => touchBox(l).right - touchBox(l).left
    expect(width('ل')).toBeGreaterThan(4 * width('ن'))
    expect(touchBox('ل').back).toBeGreaterThan(touchBox('ر').back)
    for (const letter of ['ن', 'ر', 'ت', 'ث'] as const) {
      expect((touchBox(letter).left + touchBox(letter).right) / 2, letter).toBe(ROOF_MIDLINE)
    }
  })

  it('puts ḍad along the molars: the speaker’s left on the picture’s right, the right one paler', () => {
    const { touch, lesser } = roofOf('ض')
    expect(box(touch!).left).toBeGreaterThan(ROOF_MIDLINE)
    expect(box(lesser!).right).toBeLessThan(ROOF_MIDLINE)
    expect(TONGUE.filter((m) => m.roof!.lesser)).toEqual([makhrajOfLetter('ض')])
  })

  it('claims no contact for the whistling letters: a gap, and a note in both languages', () => {
    const { touch, gap, note } = roofOf('س')
    expect(touch).toBeUndefined()
    expect(gap).toBeTruthy()
    expect(note?.ar.trim()).toBeTruthy()
    expect(note?.en.trim()).toBeTruthy()
  })
})

describe.each(['ar', 'en'] as const)('RoofDiagram in %s', (locale) => {
  const renderIn = (ui: React.ReactNode) => {
    localStorage.setItem('tajweed.locale', locale)
    return render(<LocaleProvider>{ui}</LocaleProvider>).container
  }

  it.each(TONGUE.map((m) => [m.letters[0].letter, m] as const))('draws %s’s shapes, named and described', (_letter, makhraj) => {
    const container = renderIn(<RoofDiagram makhraj={makhraj} />)
    const svg = container.querySelector('svg')!
    expect(svg).toHaveAttribute('role', 'img')
    const [titleId, descId] = svg.getAttribute('aria-labelledby')!.split(' ')
    expect(container.querySelector(`[id="${titleId}"]`)?.textContent).toBe(
      locale === 'ar' ? 'سقف الفم من أسفل' : 'Roof of the mouth, seen from below',
    )
    const desc = container.querySelector(`[id="${descId}"]`)!
    expect(desc).toHaveTextContent(makhraj.description[locale])
    const { touch, lesser, gap, note } = makhraj.roof!
    for (const [shape, d] of Object.entries({ touch, lesser, gap })) {
      expect(container.querySelector(`[data-shape="${shape}"]`)?.getAttribute('d')).toBe(d)
    }
    if (note) expect(desc).toHaveTextContent(note[locale])
    // The speaker's sides are named only where they differ.
    expect([...container.querySelectorAll('.roof-sides text')].map((el) => el.textContent)).toEqual(
      lesser ? (locale === 'ar' ? ['يمين', 'يسار'] : ['right', 'left']) : [],
    )
  })

  it('says under the picture what it cannot show', () => {
    const container = renderIn(<RoofViews pictures={[{ makhraj: makhrajOfLetter('س') }]} />)
    expect(container.querySelector('.roof-note')).toHaveTextContent(roofOf('س').note![locale])
  })

  it('draws nothing for a letter not made with the tongue', () => {
    expect(renderIn(<RoofViews pictures={[{ makhraj: makhrajOfLetter('ب') }]} />).innerHTML).toBe('')
  })
})

describe('the reading guide', () => {
  it('has a title and its explanations in both languages', () => {
    expect(MOUTH_GUIDE.paragraphs).toHaveLength(3)
    for (const text of [MOUTH_GUIDE.title, ...MOUTH_GUIDE.paragraphs]) {
      expect(text.ar.trim()).not.toBe('')
      expect(text.en.trim()).not.toBe('')
    }
  })
})
