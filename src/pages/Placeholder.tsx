import { useTranslation } from 'react-i18next'

/** Stand-in for screens that arrive in later phases. */
export default function Placeholder({ section }: { section: 'list' | 'decide' | 'guide' }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-3 pt-4">
      <h1 className="text-3xl">{t(`placeholder.${section}.title`)}</h1>
      <p className="text-muted">{t(`placeholder.${section}.body`)}</p>
      <p className="w-fit rounded-full bg-sand px-3 py-1 text-sm text-muted">
        {t('common.comingSoon')}
      </p>
    </div>
  )
}
