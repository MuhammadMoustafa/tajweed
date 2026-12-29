import { useEffect, useMemo, useRef, useState } from 'react'
import { getAyahTiming, getVerseMarkup, surahName, wordAt } from '../data/quran'
import { createHtmlAudioDriver, followAudioTime, wordsAudioSpan } from '../animations/player/audio'
import { useLocale } from '../i18n/LocaleProvider'
import { formatTemplate, ui } from '../i18n/ui'
import { exampleExcerpt } from '../lessons/quiz'
import type { LessonExample, VerseKey, WordKey } from '../lessons/types'
import type { RuleId } from '../tajweed/rules'
import { TajweedText } from './TajweedText'
import { WordedText } from './WordedText'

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
 * words; both are al-Husary's recitation (WORD_RECITATION), from the file its word timings are in
 * (`getAyahTiming`), so the word being recited (`recited`, a soft band) follows the sound.
 */
export function AyahExample({ example, highlight }: Props) {
  const { t } = useLocale()
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const [expanded, setExpanded] = useState(false)
  // The API position of the word being recited, or undefined while no word is (paused, ended, failed).
  const [recited, setRecited] = useState<number | undefined>(undefined)
  const [excerptAudio] = useState(() => createHtmlAudioDriver())
  const stopExcerpt = useRef<(() => void) | undefined>(undefined)
  const stopFollow = useRef<(() => void) | undefined>(undefined)
  const markup = getVerseMarkup(example.verseKey)
  const timing = getAyahTiming(example.verseKey)
  const excerpt = useMemo(
    () => (markup === undefined ? undefined : exampleExcerpt(markup, highlight, example)),
    [markup, highlight, example],
  )
  // Leaving the page or the example stops its audio and its word clock.
  useEffect(
    () => () => {
      stopExcerpt.current?.()
      stopFollow.current?.()
    },
    [],
  )

  // A missing verse or timing means `npm run fetch-quran` wasn't run after editing a lesson.
  if (markup === undefined || timing === undefined) return null
  const shortened = excerpt !== undefined && !expanded
  const excerptWords = (excerpt?.positions ?? []).map((p): WordKey => `${example.verseKey}:${p}`)

  // The band follows the file's clock: the word whose span holds the position (none in a pause).
  const recitedAt = (ms: number) => setRecited(wordAt(timing.spans, ms))
  const stopFollowing = () => {
    stopFollow.current?.()
    stopFollow.current = undefined
    setRecited(undefined)
  }

  const fail = () => {
    stopFollowing()
    setPlaying(false)
    setFailed(true)
  }

  const stopAll = () => {
    stopExcerpt.current?.()
    stopExcerpt.current = undefined
    audio.current?.pause()
    stopFollowing()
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
      stopExcerpt.current = excerptAudio.play(
        span,
        (excerptFailed) => {
          stopExcerpt.current = undefined
          setPlaying(false)
          setRecited(undefined)
          if (excerptFailed) setFailed(true)
        },
        recitedAt,
      )
      return
    }
    const el = audio.current
    if (!el) return
    if (el.paused) {
      // After a failed load the element stays in its error state: start the download again.
      if (el.error) el.load()
      // Offline before the ayah is cached, or playback blocked: play() rejects.
      el.play().catch(fail)
    } else stopAll()
  }

  return (
    <figure className={shortened ? 'card example shortened' : 'card example'}>
      <TajweedText
        markup={markup}
        highlight={highlight}
        marks={example.marks}
        excerpt={shortened ? excerpt : undefined}
        recited={recited ?? (playing ? undefined : example.meantWord)}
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
        <span>
          <WordedText text={t(example.note)} verseKey={example.verseKey} />
        </span>
        {example.points?.map((point, i) => (
          <span key={i} className="example-point">
            <strong>{t(point.label)}</strong> <WordedText text={t(point.text)} verseKey={example.verseKey} />
          </span>
        ))}
      </figcaption>
      {excerpt !== undefined && (
        <button type="button" className="verse-toggle" aria-expanded={expanded} onClick={toggleExpanded}>
          {t(expanded ? ui.showLess : ui.showFullAyah)}
        </button>
      )}
      <audio
        ref={audio}
        src={timing.url}
        preload="none"
        onPlay={() => {
          setPlaying(true)
          setFailed(false)
          stopFollow.current?.()
          if (audio.current) stopFollow.current = followAudioTime(audio.current, recitedAt)
        }}
        onError={fail}
        onPause={() => {
          setPlaying(false)
          stopFollowing()
        }}
        onEnded={() => {
          setPlaying(false)
          stopFollowing()
        }}
      />
    </figure>
  )
}
