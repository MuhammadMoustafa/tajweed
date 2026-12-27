import type { Bilingual } from '../i18n/bilingual'
import { useLocale } from '../i18n/LocaleProvider'
import { ui } from '../i18n/ui'
import { navSectionOf, type NavSection, type Route } from '../useHashRoute'
import { UpdateButton } from '../update/UpdateButton'

const NAV: { section: NavSection; href: string; label: Bilingual }[] = [
  { section: 'lessons', href: '#/', label: ui.lessons },
  { section: 'letters', href: '#/letters', label: ui.lettersTitle },
  { section: 'progress', href: '#/progress', label: ui.progressTitle },
  { section: 'about', href: '#/about', label: ui.aboutTitle },
]

/**
 * The header on every page, in two rows: the logo, the app name (home), then the Update button (APK,
 * while a newer release is put off) and the language button; then the navigation, with the current
 * page in bold, underlined and accent-colored, and aria-current.
 */
export function SiteHeader({ route }: { route: Route }) {
  const { locale, setLocale, t } = useLocale()
  const current = navSectionOf(route)
  return (
    <header className="app-header">
      <div className="header-top">
        <a href="#/" className="brand">
          <img src="./icon.svg" alt="" className="brand-logo" width={32} height={32} />
          <h1>{t(ui.appTitle)}</h1>
        </a>
        <div className="header-actions">
          <UpdateButton />
          <button
            type="button"
            className="lang-toggle"
            lang={locale === 'ar' ? 'en' : 'ar'}
            onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
          >
            {t(ui.switchLanguage)}
          </button>
        </div>
      </div>
      <nav className="site-nav" aria-label={t(ui.siteNav)}>
        <ul>
          {NAV.map(({ section, href, label }) => (
            <li key={section}>
              <a href={href} className="nav-link" aria-current={section === current ? 'page' : undefined}>
                {t(label)}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
