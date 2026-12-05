import { makeT } from '@/lib/i18n/dict'

export default function Credits({ locale }: { locale: string }) {
  const t = makeT(locale)
  return (
    <p className="text-[9px] leading-relaxed text-center" style={{ color: 'rgba(255,255,255,0.3)' }}>
      ♪ {t('creditsSong')}: «La Noche Sonríe» — Suno
      <span className="mx-1.5">·</span>
      {t('creditsSite')} Claude Code
      <span className="mx-1.5">·</span>
      {t('creditsAssets')} Castell
    </p>
  )
}
