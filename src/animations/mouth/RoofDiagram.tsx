import { useId } from 'react'
import type { Bilingual } from '../../i18n/bilingual'
import { Localized, useLocale } from '../../i18n/LocaleProvider'
import type { Makhraj } from './makharij'
import { arrowHead, pathThrough } from './regions'
import { ROOF_MIDLINE, ROOF_VIEW } from './roof'

const TITLE: Bilingual = { ar: 'سقف الفم من أسفل', en: 'Roof of the mouth, seen from below' }
const LEFT: Bilingual = { ar: 'يسار', en: 'left' }
const RIGHT: Bilingual = { ar: 'يمين', en: 'right' }

const OUTLINE =
  'M24 185 L24 112 C24 44 65 4 120 4 C175 4 216 44 216 112 L216 185 C216 238 176 264 120 264 ' +
  'C64 264 24 238 24 185 Z'
/** The gum ridge behind the upper front teeth, then the hard palate, the soft palate and uvula. */
const GUMS =
  'M57 108 C62 82 70 62 80 48 C90 36 105 30 120 30 C135 30 150 36 160 48 C170 62 178 82 183 108 ' +
  'L170 112 C166 96 158 85 146 78 C138 73 130 72 120 72 C110 72 102 73 94 78 C82 85 74 96 70 112 Z'
const HARD_PALATE =
  'M57 108 C62 82 70 62 80 48 C90 36 105 30 120 30 C135 30 150 36 160 48 C170 62 178 82 183 108 ' +
  'C189 135 190 158 188 180 C158 168 82 168 52 180 C50 158 51 135 57 108 Z'
const SOFT_PALATE =
  'M52 180 C82 168 158 168 188 180 C186 213 166 232 134 236 C128 238 126 254 120 254 ' +
  'C114 254 112 238 106 236 C74 232 54 213 52 180 Z'

/** One half of the upper teeth, incisor to last molar: centre, width along the arch, depth, turn. */
const TEETH: readonly (readonly [number, number, number, number, number])[] = [
  [132, 22, 22, 16, 4],
  [153, 27, 18, 15, 22],
  [170, 39, 18, 17, 44],
  [182, 56, 19, 18, 60],
  [190, 77, 20, 20, 72],
  [196, 103, 27, 24, 80],
  [200, 133, 27, 24, 87],
  [200, 162, 25, 22, 93],
]
const BOTH_HALVES = TEETH.flatMap(([x, y, w, h, turn]) => [
  [x, y, w, h, turn],
  [2 * ROOF_MIDLINE - x, y, w, h, -turn],
])

/** Where the air leaves the whistling letters' gap, forward past the teeth. */
const AIR: readonly (readonly [number, number])[] = [
  [ROOF_MIDLINE, 68],
  [ROOF_MIDLINE, 3],
]

/** Where the speaker's side names sit, just behind the molars: the picture's left one, mirrored. */
const SIDE_NAME = { x: 40, y: 214 }

/**
 * The roof of the mouth seen from below, with where the tongue touches it for one tongue makhraj
 * (its `roof`, see roof.ts): what the side view (MouthDiagram) cannot tell apart.
 */
export function RoofDiagram({ makhraj }: { makhraj: Makhraj }) {
  const { t } = useLocale()
  const id = useId().replace(/[^\w-]/g, '')
  const roof = makhraj.roof
  if (!roof) return null

  return (
    <svg
      viewBox={`${ROOF_VIEW.x} 0 ${ROOF_VIEW.width} ${ROOF_VIEW.height}`}
      role="img"
      aria-labelledby={`${id}-title ${id}-desc`}
      className="roof-diagram"
      direction="ltr"
      data-roof={makhraj.letters[0].letter}
    >
      <title id={`${id}-title`}>{t(TITLE)}</title>
      <desc id={`${id}-desc`}>
        {t(makhraj.description)}
        {roof.note && ` ${t(roof.note)}`}
      </desc>
      <g aria-hidden="true">
        <path d={OUTLINE} className="anat-skin" />
        <ellipse cx={ROOF_MIDLINE} cy={244} rx={52} ry={16} className="anat-cavity" />
        <path d={HARD_PALATE} className="roof-hard" />
        <path d={GUMS} className="roof-gums" />
        <path d={SOFT_PALATE} className="roof-soft" />
        {BOTH_HALVES.map(([x, y, w, h, turn]) => (
          <rect
            key={`${x} ${y}`}
            x={x - w / 2}
            y={y - h / 2}
            width={w}
            height={h}
            rx={6}
            transform={`rotate(${turn} ${x} ${y})`}
            className="roof-tooth"
          />
        ))}
        {roof.lesser && <path d={roof.lesser} className="roof-touch roof-lesser" data-shape="lesser" />}
        {roof.touch && <path d={roof.touch} className="roof-touch" data-shape="touch" />}
        {roof.gap && (
          <>
            <path d={roof.gap} className="roof-gap" data-shape="gap" />
            <path d={pathThrough(AIR)} className="roof-air" />
            <path d={arrowHead(AIR)} className="roof-air-head" />
          </>
        )}
        {/* Only where the sides differ: the names are the speaker's, mirrored in this view. */}
        {roof.lesser && (
          <g className="roof-sides">
            <text x={SIDE_NAME.x} y={SIDE_NAME.y} textAnchor="middle">
              {t(RIGHT)}
            </text>
            <text x={2 * ROOF_MIDLINE - SIDE_NAME.x} y={SIDE_NAME.y} textAnchor="middle">
              {t(LEFT)}
            </text>
          </g>
        )}
      </g>
    </svg>
  )
}

/** One roof picture of a row: `hidden` keeps its column, `opacity` fades a letter that merged away. */
export interface RoofPicture {
  makhraj: Makhraj
  opacity?: number
  hidden?: boolean
  /** Written under the picture, where the frame shows more than one letter; `colored` marks the one
   *  that merges away (--tj-silent). */
  letters?: readonly { letter: string; colored?: boolean }[]
}

/**
 * A frame's roof view: the pictures side by side, left to right as given in every language, under
 * one caption. Nothing for makharij that are not on the tongue.
 */
export function RoofViews({ pictures }: { pictures: readonly RoofPicture[] }) {
  const shown = pictures.filter((p) => p.makhraj.roof)
  if (shown.length === 0) return null
  return (
    <figure className="roof-views">
      <div className="roof-row" dir="ltr">
        {shown.map(({ makhraj, opacity, hidden, letters }) => (
          <div
            key={makhraj.letters[0].letter}
            className="roof-picture"
            style={{ opacity, visibility: hidden ? 'hidden' : undefined }}
          >
            <RoofDiagram makhraj={makhraj} />
            {letters && (
              <div className="roof-letters" lang="ar" dir="rtl">
                {letters.map(({ letter, colored }) => (
                  <span key={letter} data-colored={colored || undefined}>
                    {letter}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <figcaption>
        <Localized text={TITLE} />
        {shown.map(
          ({ makhraj, hidden }) =>
            !hidden &&
            makhraj.roof?.note && (
              <span key={makhraj.letters[0].letter} className="roof-note">
                <Localized text={makhraj.roof.note} />
              </span>
            ),
        )}
      </figcaption>
    </figure>
  )
}
