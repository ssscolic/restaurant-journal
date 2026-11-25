import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { brand } from '@/config/brand'
import type { PartnerContext } from '@/domain/types'
import { ListScopeProvider, type ListScope } from '@/features/list/scope'
import { useServices } from '@/hooks/services'
import { forgetPartnerToken, savePartnerToken } from './partnerSession'

type State = { status: 'loading' } | { status: 'invalid' } | { status: 'ready'; ctx: PartnerContext }

/**
 * Wraps every page under /p/:token. Validates the personal link, remembers it
 * on this device, and hands the shared-list screens a partner-scoped context.
 */
export function PartnerGate() {
  const { t } = useTranslation()
  const { token = '' } = useParams()
  const { partners } = useServices()
  const navigate = useNavigate()
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let active = true
    void partners.resolve(token).then((ctx) => {
      if (!active) return
      if (ctx) savePartnerToken(token)
      else forgetPartnerToken()
      setState(ctx ? { status: 'ready', ctx } : { status: 'invalid' })
    })
    return () => {
      active = false
    }
  }, [partners, token])

  const ctx = state.status === 'ready' ? state.ctx : null
  const scope = useMemo<ListScope | null>(
    () =>
      ctx && {
        coupleId: ctx.coupleId,
        actor: 'partner',
        ownerName: ctx.ownerName,
        partnerName: ctx.partnerName,
        listPath: `/p/${token}`,
        addPath: `/p/${token}/add`,
        decidePath: `/p/${token}/decide`,
        checkInPath: `/p/${token}/checkin`,
      },
    [ctx, token],
  )

  if (state.status === 'loading') {
    return (
      <div className="grid min-h-dvh place-items-center text-muted" role="status">
        {t('common.loading')}
      </div>
    )
  }

  if (state.status === 'invalid' || !ctx || !scope) {
    return (
      <main id="main" tabIndex={-1} className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-6 py-10 outline-none">
        <span className="font-display text-2xl text-clay">{brand.name}</span>
        <h1 className="text-3xl">{t('partner.invalidTitle')}</h1>
        <p className="text-muted">{t('partner.invalidBody')}</p>
        <p className="rounded-2xl bg-sand px-4 py-3 text-sm text-muted">{t('invite.demoNote')}</p>
        <Link
          to="/welcome"
          className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-line px-5 font-medium hover:bg-sand"
        >
          {t('partner.haveAccount')}
        </Link>
      </main>
    )
  }

  return (
    <ListScopeProvider value={scope}>
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-cream">
        <header className="flex flex-col gap-1 px-5 pt-[max(env(safe-area-inset-top),1rem)] pb-2">
          <div className="flex items-center justify-between gap-3">
            <span className="font-display text-xl text-clay">{brand.name}</span>
            <LanguageSwitch />
          </div>
          <p className="text-sm text-muted">
            {t('partner.invitedBy', { name: ctx.partnerName, owner: ctx.ownerName })}
          </p>
        </header>
        <main id="main" tabIndex={-1} className="flex-1 px-5 pb-6 outline-none">
          <Outlet />
        </main>
        <footer className="px-5 pb-28 text-center">
          <button
            type="button"
            onClick={() => {
              forgetPartnerToken()
              navigate('/welcome')
            }}
            className="min-h-11 px-3 text-sm text-muted underline underline-offset-2"
          >
            {t('partner.notYou', { name: ctx.partnerName })}
          </button>
        </footer>
        <nav
          aria-label={t('nav.main')}
          className="fixed inset-x-0 bottom-0 z-10 mx-auto flex w-full max-w-md justify-around border-t border-line bg-cream/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
        >
          {[
            { to: `/p/${token}`, label: t('nav.list'), end: true },
            { to: `/p/${token}/decide`, label: t('nav.decide'), end: false },
          ].map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-16 flex-1 items-center justify-center px-1 text-base font-medium ${
                  isActive ? 'text-clay' : 'text-muted'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </ListScopeProvider>
  )
}
