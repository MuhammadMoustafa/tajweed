import { useEffect, useMemo, useRef, useState } from 'react'
import { getVerseMarkup, surahName, verseAudioUrl, WORD_RECITATION } from '../data/quran'
import { createHtmlAudioDriver, wordsAudioSpan } from '../animations/player/audio'
import { useLocale } from '../i18n/LocaleProvider'
import { formatTemplate, ui } from '../i18n/ui'
import { exampleExcerpt } from '../lessons/quiz'
import type { LessonExample, VerseKey, WordKey } from '../lessons/types'
import type { RuleId } from '../tajweed/rules'
import { TajweedText } from './TajweedText'

/** The ayah a text is from, by surah name and number, in the reader's language. */
export function VerseRef({ verseKey }: { verseKey: VerseKey }) {
  const { locale, t } = useLocale()
  const [surah, ayah] = verseKey.split(':').map(Number)
  return (
    <span className="verse-key" data-verse-key={verseKey}>
      {formatTemplate(locale, ui.verseRef, { surah: t(surahName(surah)), number: surah, ayah })}
    </span>
  )
}

interface Props {
  example: LessonExample
  highlight: readonly RuleId[]
}

/**
 * A lesson example: its ayah (or, for a long one, the excerpt of its words, src/lessons/quiz.ts
 * exampleExcerpt). Listen plays the whole ayah in the full view, and in the excerpt only its shown
 * words, from al-Husary's recitation (WORD_RECITATION).
 */
export function AyahExample({ example, highlight }: Props) {
  const { t } = useLocale()
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [excerptAudio] = useState(() => createHtmlAudioDriver())
  const stopExcerpt = useRef<(() => void) | undefined>(undefined)
  const markup = getVerseMarkup(example.verseKey)
  const excerpt = useMemo(
    () => (markup === undefined ? undefined : exampleExcerpt(markup, highlight, example)),
    [markup, highlight, example],
  )
  // Leaving the page or the example stops its excerpt.
  useEffect(() => () => stopExcerpt.current?.(), [])

  // A missing verse means `npm run fetch-quran` wasn't run after editing a lesson.
  if (markup === undefined) return null
  const shortened = excerpt !== undefined && !expanded
  const excerptWords = (excerpt?.positions ?? []).map((p): WordKey => `${example.verseKey}:${p}`)

  const fail = () => {
    setPlaying(false)
    setFailed(true)
  }

  const stopAll = () => {
    stopExcerpt.current?.()
    stopExcerpt.current = undefined
    audio.current?.pause()
    setPlaying(false)
  }

  const toggleExpanded = () => {
    stopAll()
    setExpanded((on) => !on)
  }

  const toggle = () => {
    if (shortened) {
      if (stopExcerpt.current) return stopAll()
      const span = wordsAudioSpan(excerptWords)
      // The excerpt's words are fetched with the lesson (fetch-quran); missing ones are a broken build.
      if (!span) return fail()
      setFailed(false)
      setPlaying(true)
      stopExcerpt.current = excerptAudio.play(span, (excerptFailed) => {
        stopExcerpt.current = undefined
        setPlaying(false)
        if (excerptFailed) setFailed(true)
      })
      return
    }
    const el = audio.current
    if (!el) return
    if (el.paused) {
      // After a failed load the element stays in its error state: start the download again.
      if (el.error) el.load()
      // Offline before the ayah is cached, or playback blocked: play() rejects.
      el.play().catch(fail)
    } else el.pause()
  }

  return (
    <figure className={shortened ? 'card example shortened' : 'card example'}>
      <TajweedText
        markup={markup}
        highlight={highlight}
        marks={example.marks}
        excerpt={shortened ? excerpt : undefined}
      />
      <figcaption>
        <button type="button" className="play" onClick={toggle} aria-pressed={playing}>
          {playing ? '⏸ ' + t(ui.pause) : '▶ ' + t(ui.listen)}
        </button>
        <VerseRef verseKey={example.verseKey} />
        {failed && (
          <span role="alert" className="audio-error">
            {t(ui.audioFailed)}
          </span>
        )}
        <span>{t(example.note)}</span>
      </figcaption>
      {shortened && (
        <p className="audio-credit">
          {t(ui.recitedBy)} {t(WORD_RECITATION.reciter)}
        </p>
      )}
      {excerpt !== undefined && (
        <button type="button" className="verse-toggle" aria-expanded={expanded} onClick={toggleExpanded}>
          {t(expanded ? ui.showLess : ui.showFullAyah)}
        </button>
      )}
      <audio
        ref={audio}
        src={verseAudioUrl(example.verseKey)}
        preload="none"
        onPlay={() => {
          setPlaying(true)
          setFailed(false)
        }}
        onError={fail}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
    </figure>
  )
}
