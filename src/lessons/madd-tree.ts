import type { Bilingual } from '../i18n/bilingual'
import type { ColorToken } from '../tajweed/rules'
import type { SummaryLeaf, SummaryTree } from './types'

// The madd kinds by what follows the madd letter, stating only what the madd lessons state
// (natural-madd, muttasil-munfasil, madd-lazim, other-madd, badal-silah). Each color is the token the
// text coloring uses for that length; badal and ʿiwad, which the app leaves uncolored, take their
// 2-count one.
const TWO: Bilingual = { ar: '٢', en: '2' }
const FOUR_OR_FIVE: Bilingual = { ar: '٤ أو ٥', en: '4 or 5' }
const SIX: Bilingual = { ar: '٦', en: '6' }
const CHOICE: Bilingual = { ar: '٢ أو ٤ أو ٦', en: '2, 4 or 6' }

const leaf =
  (color: ColorToken, counts: Bilingual) =>
  (ar: string, en: string, note?: Bilingual): SummaryLeaf => ({ name: { ar, en }, note, counts, color })

const two = leaf('madd-normal', TWO)
const hamza = leaf('madd-obligatory', FOUR_OR_FIVE)
const lazim = leaf('madd-necessary', SIX)
const stopping = leaf('madd-permissible', CHOICE)

const PRONOUN_HA: Bilingual = { ar: 'هاء الضمير', en: 'The pronoun ha' }

export const maddTree: SummaryTree = {
  title: { ar: 'المدّ: ما الذي بعد حرف المدّ؟', en: 'Madd: what comes after the madd letter?' },
  branches: [
    {
      heading: { ar: 'لا همزة ولا سكون: حركتان', en: 'No hamza and no sukun: 2 counts' },
      groups: [
        {
          leaves: [
            two('الطبيعي', 'Natural madd'),
            two('البدل', 'Badal', { ar: 'همزة قبل حرف المدّ', en: 'A hamza before the madd letter' }),
            two('الصلة الصغرى', 'Silah sughra', PRONOUN_HA),
            two('العوض', 'ʿIwad', { ar: 'تنوين فتح، عند الوقف', en: 'Tanween fath, when stopping' }),
          ],
        },
      ],
    },
    {
      heading: { ar: 'بعده همزة', en: 'A hamza follows' },
      groups: [
        {
          leaves: [
            hamza('الواجب المتصل', 'Wajib muttasil', { ar: 'في كلمة واحدة', en: 'In one word' }),
            hamza('الجائز المنفصل', 'Jaiz munfasil', { ar: 'في كلمتين', en: 'In two words' }),
            hamza('الصلة الكبرى', 'Silah kubra', PRONOUN_HA),
          ],
        },
      ],
    },
    {
      heading: { ar: 'بعده سكون', en: 'A sukun follows' },
      groups: [
        {
          heading: { ar: 'أصلي (وصلًا ووقفًا): اللازم', en: 'Original (reading on or stopping): lazim' },
          leaves: [
            lazim('كلْمي مثقَّل', 'Kalimi muthaqqal'),
            lazim('كلْمي مخفَّف', 'Kalimi mukhaffaf'),
            lazim('حرفي مثقَّل', 'Harfi muthaqqal'),
            // The necessary madd lesson's one exception to 6 counts.
            lazim('حرفي مخفَّف', 'Harfi mukhaffaf', { ar: 'العين فيها وجهان: ٤ أو ٦', en: 'ʿAyn has two ways: 4 or 6' }),
          ],
        },
        {
          heading: { ar: 'عارض بسبب الوقف', en: 'Temporary, from stopping' },
          leaves: [stopping('العارض للسكون', 'ʿArid lis-sukun')],
        },
      ],
    },
    {
      heading: { ar: 'حرف لين قبل آخر الكلمة', en: 'A leen letter before the last letter of the word' },
      groups: [{ leaves: [stopping('مدّ اللين', 'Leen', { ar: 'عند الوقف فقط', en: 'Only when stopping' })] }],
    },
  ],
}
