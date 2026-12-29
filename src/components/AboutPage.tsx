import { WORD_RECITATION } from '../data/quran'
import { getMatnMeta, MUTOON_SOURCE } from '../data/mutoon'
import { useLocale } from '../i18n/LocaleProvider'
import { formatTemplate, ui } from '../i18n/ui'
import { UpdateStatus } from '../update/UpdateStatus'
import { ContactLinks } from './ContactLinks'

const EXTERNAL = { target: '_blank', rel: 'noopener noreferrer' } as const
const QURAN_FOUNDATION_URL = 'https://quran.com'
const EVERYAYAH_URL = 'https://everyayah.com'
/** The King Fahd Complex's font site; its license is inside the font file the app ships. */
const QURAN_FONT_URL = 'https://fonts.qurancomplex.gov.sa/'
/** Licence texts shipped with the @fontsource packages (all SIL Open Font License 1.1). */
const FONTS = [
  { name: 'Noto Naskh Arabic', pkg: 'noto-naskh-arabic' },
  { name: 'Noto Sans', pkg: 'noto-sans' },
]
const fontLicenseUrl = (pkg: string) => `https://unpkg.com/@fontsource/${pkg}/LICENSE`

/**
 * About page (#/about): one open card per section, in this order: version and updates (the APK's
 * check, UpdateStatus), what the app is, sources and credits, review status, contact and reporting.
 */
export function AboutPage() {
  const { locale, t } = useLocale()
  return (
    <article className="about-page">
      <h2>{t(ui.aboutTitle)}</h2>

      <section className="about-card">
        <h3>{t(ui.aboutVersionTitle)}</h3>
        <UpdateStatus />
      </section>

      <section className="about-card">
        <h3>{t(ui.aboutWhatTitle)}</h3>
        <p>{t(ui.aboutWhat)}</p>
      </section>

      <section className="about-card">
        <h3>{t(ui.aboutSourcesTitle)}</h3>
        <p>
          {formatTemplate(locale, ui.aboutQuranText, { reciter: t(WORD_RECITATION.reciter) })}{' '}
          <a href={QURAN_FOUNDATION_URL} {...EXTERNAL}>
            <bdi>Quran Foundation (quran.com)</bdi>
          </a>
        </p>
        <p>
          {formatTemplate(locale, ui.aboutAyahAudio, { reciter: t(WORD_RECITATION.reciter) })}{' '}
          <a href={EVERYAYAH_URL} {...EXTERNAL}>
            <bdi>EveryAyah</bdi>
          </a>
        </p>
        <p>
          {t(ui.aboutPoems)}{' '}
          <a href="https://www.alukah.net" {...EXTERNAL} lang="en" dir="ltr">
            {MUTOON_SOURCE.publisher}
          </a>
        </p>
        {/* dir is on the link, not the item: the bullet stays on the page's own side, while the title's
            trailing punctuation keeps its right-to-left order on the English page. */}
        <ul>
          {(['tuhfa', 'jazariyya'] as const).map((id) => {
            const meta = getMatnMeta(id)
            return (
              <li key={id}>
                <a href={meta.url} {...EXTERNAL} lang="ar" dir="rtl">
                  {meta.title}
                </a>
              </li>
            )
          })}
        </ul>
        <p>
          {t(ui.aboutQuranFont)}{' '}
          <a href={QURAN_FONT_URL} {...EXTERNAL}>
            <bdi>fonts.qurancomplex.gov.sa</bdi>
          </a>
        </p>
        <p>{t(ui.aboutFonts)}</p>
        <ul>
          {FONTS.map((font) => (
            <li key={font.pkg}>
              <span lang="en" dir="ltr">
                {font.name} (
                <a href={fontLicenseUrl(font.pkg)} {...EXTERNAL}>
                  {t(ui.aboutFontLicense)}
                </a>
                )
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="about-card">
        <h3>{t(ui.aboutReviewTitle)}</h3>
        <p>{t(ui.aboutReview)}</p>
      </section>

      <section className="about-card">
        <h3>{t(ui.aboutContactTitle)}</h3>
        <p>{t(ui.aboutContactHint)}</p>
        <ContactLinks />
      </section>
    </article>
  )
}
