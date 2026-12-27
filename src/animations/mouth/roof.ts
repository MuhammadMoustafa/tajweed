import type { Bilingual } from '../../i18n/bilingual'

/**
 * Where the tongue meets the roof of the mouth for one tongue makhraj, as RoofDiagram draws it:
 * SVG paths in ROOF_VIEW coordinates (only M, C, L, Z, so tests can read their points). Seen from
 * below, the front teeth are at the top, the throat at the bottom and the speaker's left on the
 * picture's right. The paths live in the makharij data (makharij.ts).
 */
export interface RoofContact {
  /** Where the tongue touches, filled. Absent when nothing touches the roof (the whistling letters). */
  touch?: string
  /** The other side of the mouth, possible but less common (ḍad's right side), filled paler. */
  lesser?: string
  /** No touch: the outline, drawn dashed, of the gap the air passes forward through. */
  gap?: string
  /** What this view cannot show, said under the picture. */
  note?: Bilingual
}

/** RoofDiagram's viewBox, cropped to the mouth so it stays large on a phone. */
export const ROOF_VIEW = { x: 20, width: 200, height: 268 } as const

/** The middle of the mouth, front to back: what the two sides mirror. */
export const ROOF_MIDLINE = ROOF_VIEW.x + ROOF_VIEW.width / 2
