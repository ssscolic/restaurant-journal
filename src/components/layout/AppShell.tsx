import { NavLink, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { brand } from '@/config/brand'
import {
  DecideIcon,
  GuideIcon,
  HomeIcon,
  ListIcon,
  SettingsIcon,
} from '@/components/ui/icons'

const tabs = [
  { to: '/', key: 'nav.home', Icon: HomeIcon, end: true },
  { to: '/list', key: 'nav.list', Icon: ListIcon },
  { to: '/decide', key: 'nav.decide', Icon: DecideIcon },
  { to: '/guide', key: 'nav.guide', Icon: GuideIcon },
] as const

export function AppShell() {
  const { t } = useTranslation()
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-cream">
      <a
        href="#main"
        className="sr-only z-50 rounded-xl bg-white px-4 py-3 font-medium focus:not-sr-only focus:absolute focus:left-3 focus:top-3"
      >
        {t('nav.skip')}
      </a>
      <header className="flex items-center justify-between px-5 pt-[max(env(safe-area-inset-top),1rem)] pb-2">
        <span className="font-display text-xl text-clay">{brand.name}</span>
        <NavLink
          to="/settings"
          aria-label={t('nav.settings')}
          className="grid size-11 place-items-center rounded-full text-ink hover:bg-sand"
        >
          <SettingsIcon />
        </NavLink>
      </header>

      <main id="main" tabIndex={-1} className="flex-1 px-5 pb-28 outline-none">
        <Outlet />
      </main>

      <nav
        aria-label={t('nav.main')}
        className="fixed inset-x-0 bottom-0 z-10 mx-auto flex w-full max-w-md justify-around border-t border-line bg-cream/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        {tabs.map(({ to, key, Icon, ...rest }) => (
          <NavLink
            key={to}
            to={to}
            end={'end' in rest}
            className={({ isActive }) =>
              `flex min-h-16 flex-1 flex-col items-center justify-center gap-1 px-1 text-xs font-medium ${
                isActive ? 'text-clay' : 'text-muted'
              }`
            }
          >
            <Icon />
            <span className="max-w-full truncate">{t(key)}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
