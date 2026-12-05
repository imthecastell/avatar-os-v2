import { makeT } from '@/lib/i18n/dict'

export default function Credits({ locale }: { locale: string }) {
  const t = makeT(locale)
  return (
    <p className="av-mono text-[8px] leading-relaxed text-center" style={{ color: 'rgba(245,232,210,0.38)', letterSpacing: '0.04em' }}>
      ♪ {t('creditsSong')}: «La Noche Sonríe» — Suno
      <span className="mx-1.5">·</span>
      {t('creditsSite')} Claude Code
      <span className="mx-1.5">·</span>
      {t('creditsAssets')} Castell
    </p>
  )
}
