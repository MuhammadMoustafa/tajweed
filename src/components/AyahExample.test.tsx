import { act, fireEvent, waitFor, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getVerseMarkup, surahName, WORD_RECITATION } from '../data/quran'
import { wordsAudioSpan } from '../animations/player/audio'
import { verseWordTexts } from '../lessons/quiz'
import type { WordKey } from '../lessons/types'
import { formatNumber } from '../i18n/bilingual'
import { LocaleProvider } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import type { LessonExample } from '../lessons/types'
import { AyahExample } from './AyahExample'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

const example: LessonExample = { verseKey: '112:1', note: { ar: 'ملاحظة', en: 'A note' } }

describe('AyahExample', () => {
  it.each(['ar', 'en'] as const)('names and numbers the surah, and numbers the ayah, in %s', (locale) => {
    localStorage.setItem('tajweed.locale', locale)
    const { container } = render(
      <LocaleProvider>
        <AyahExample example={example} highlight={[]} />
      </LocaleProvider>,
    )
    const ref = container.querySelector('.verse-key')!
    expect(ref).toHaveAttribute('data-verse-key', '112:1')
    expect(ref.textContent).toContain(surahName(112)[locale])
    expect(ref.textContent).toContain(`(${formatNumber(locale, 112)})`)
    expect(ref.textContent).toContain(formatNumber(locale, 1))
  })
})

describe('AyahExample playback failure', () => {
  const setup = (locale: 'ar' | 'en') => {
    localStorage.setItem('tajweed.locale', locale)
    const view = render(
      <LocaleProvider>
        <AyahExample example={example} highlight={[]} />
      </LocaleProvider>,
    )
    const audio = view.container.querySelector('audio')!
    const button = view.container.querySelector<HTMLButtonElement>('button.play')!
    return { audio, button, container: view.container }
  }

  it.each(['ar', 'en'] as const)('explains a rejected play() in %s and resets the button', async (locale) => {
    const { audio, button, container } = setup(locale)
    vi.spyOn(audio, 'play').mockRejectedValue(new Error('blocked'))
    fireEvent.play(audio)
    expect(button).toHaveAttribute('aria-pressed', 'true')
    await act(async () => {
      fireEvent.click(button)
    })
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(container.querySelector('[role="alert"]')).toHaveTextContent(ui.audioFailed[locale])
  })

  it.each(['ar', 'en'] as const)('explains a media error event in %s, and clears it on the next play', (locale) => {
    const { audio, button, container } = setup(locale)
    fireEvent.play(audio)
    fireEvent.error(audio)
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(container.querySelector('[role="alert"]')).toHaveTextContent(ui.audioFailed[locale])
    fireEvent.play(audio)
    expect(container.querySelector('[role="alert"]')).toBeNull()
  })

  it('starts the download again when Listen is pressed after a failed load', async () => {
    const { audio, button } = setup('en')
    Object.defineProperty(audio, 'error', { configurable: true, value: { code: 2 } })
    const load = vi.spyOn(audio, 'load').mockImplementation(() => {})
    const play = vi.spyOn(audio, 'play').mockResolvedValue()
    fireEvent.error(audio)
    await act(async () => {
      fireEvent.click(button)
    })
    expect(load).toHaveBeenCalledTimes(1)
    expect(play).toHaveBeenCalledTimes(1)
    expect(load.mock.invocationCallOrder[0]).toBeLessThan(play.mock.invocationCallOrder[0])
  })
})

describe('AyahExample excerpt', () => {
  // 12:11 (imalah lesson): one colored letter in the sixth of its eleven words.
  const long: LessonExample = {
    verseKey: '12:11',
    note: { ar: 'ملاحظة', en: 'A note' },
    marks: [{ word: 6, letter: 3, rule: 'hafs_special' }],
  }
  const words = verseWordTexts(getVerseMarkup('12:11')!)

  // The excerpt plays through the driver's audio element: a fake records the span it was given.
  const fakeAudio = () => {
    const el = { src: '', currentTime: 0, error: null, paused: true, play: vi.fn(() => Promise.resolve()), pause: vi.fn(), load: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() }
    class FakeAudio {
      constructor() {
        return el
      }
    }
    vi.stubGlobal('Audio', FakeAudio)
    return el
  }

  afterEach(() => vi.unstubAllGlobals())

  it.each(['ar', 'en'] as const)('shows the colored word with one word either side, and names al-Husary, in %s', (locale) => {
    localStorage.setItem('tajweed.locale', locale)
    const { container } = render(
      <LocaleProvider>
        <AyahExample example={long} highlight={['hafs_special']} />
      </LocaleProvider>,
    )
    const quran = container.querySelector('.quran')!.textContent!
    for (const i of [4, 5, 6]) expect(quran).toContain(words[i])
    expect(quran).not.toContain(words[0])
    expect(quran).toContain('…')
    expect(container.querySelector('.audio-credit')).toHaveTextContent(`${ui.recitedBy[locale]} ${WORD_RECITATION.reciter[locale]}`)
    expect(container.querySelector('.verse-toggle')).toHaveTextContent(ui.showFullAyah[locale])
  })

  it('plays only the shown words, from al-Husary, and the full ayah from Alafasy when expanded', () => {
    const el = fakeAudio()
    const { container } = render(
      <LocaleProvider>
        <AyahExample example={long} highlight={['hafs_special']} />
      </LocaleProvider>,
    )
    fireEvent.click(container.querySelector('button.play')!)
    const span = wordsAudioSpan([5, 6, 7].map((p) => `12:11:${p}` as WordKey))!
    expect(el.src).toBe(`${span.url}#t=${span.start / 1000},${span.end / 1000}`)
    expect(span.url).toContain('Husary')

    // Expanded: the whole ayah, the reciter credit goes, Listen plays the ayah file.
    fireEvent.click(container.querySelector('.verse-toggle')!)
    expect(container.querySelector('.quran')!.textContent).toContain(words[0])
    expect(container.querySelector('.audio-credit')).toBeNull()
    expect(container.querySelector('.verse-toggle')).toHaveTextContent(ui.showLess.en)
    expect(container.querySelector('audio')!.getAttribute('src')).toContain('everyayah.com')
  })

  it.each(['ar', 'en'] as const)('says in %s when the shown words cannot be played', async (locale) => {
    localStorage.setItem('tajweed.locale', locale)
    const el = fakeAudio()
    el.play.mockImplementation(() => Promise.reject(new Error('offline')))
    const { container } = render(
      <LocaleProvider>
        <AyahExample example={long} highlight={['hafs_special']} />
      </LocaleProvider>,
    )
    fireEvent.click(container.querySelector('button.play')!)
    await waitFor(() => expect(container.querySelector('[role="alert"]')).toHaveTextContent(ui.audioFailed[locale]))
    expect(container.querySelector('button.play')).toHaveAttribute('aria-pressed', 'false')
  })

  it('shows a short ayah whole, with no toggle', () => {
    const { container } = render(
      <LocaleProvider>
        <AyahExample example={{ verseKey: '1:1', note: { ar: '', en: '' } }} highlight={['madda_normal']} />
      </LocaleProvider>,
    )
    expect(container.querySelector('.verse-toggle')).toBeNull()
    expect(container.querySelector('.audio-credit')).toBeNull()
  })
})
