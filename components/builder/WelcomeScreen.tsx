'use client'

import { useState } from 'react'
import Credits from '@/components/builder/Credits'
import TechBackdrop from '@/components/ui/TechBackdrop'
import { IconSparkles, IconKey, IconUnlock, IconArrowRight } from '@/components/ui/Icons'
import dynamic from 'next/dynamic'
import type { AvatarState, Layer, Asset, SiteSettings, Collection } from '@/types'
import { makeT } from '@/lib/i18n/dict'
import LocaleSwitcher from '@/components/builder/LocaleSwitcher'

const AvatarCanvas = dynamic(() => import('@/components/builder/AvatarCanvas'), {
  ssr: false,
  loading: () => <div className="w-full h-full" style={{ background: 'rgba(255,255,255,0.02)' }} />,
})

interface Props {
  locale:         string
  onLocaleChange: (locale: string) => void
  collection:     Collection
  layers:         Layer[]
  assets:         Asset[]
  settings:       SiteSettings | null
  onEnter:        (unlock: { keywordId: string } | null) => void
}

const DEFAULT_INSTAGRAM = 'https://www.instagram.com/manueltoorres/'

/** Saca el @usuario de una URL de Instagram (instagram.com/usuario/…) */
function instagramHandle(url: string): string | null {
  const m = url.match(/instagram\.com\/([A-Za-z0-9._]+)/i)
  return m ? `@${m[1]}` : null
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  )
}

const SOCIAL_ICONS: Record<string, string> = {
  socialTiktok:    '🎵',
  socialTwitter:   '🐦',
  socialWebsite:   '🌐',
}

export default function WelcomeScreen({ locale, onLocaleChange, collection, layers, assets, settings, onEnter }: Props) {
  const t = makeT(locale)
  const [keyword, setKeyword]   = useState('')
  const [status, setStatus]     = useState<'idle' | 'loading' | 'err'>('idle')

  const message =
    (locale === 'es' ? settings?.welcomeMessageEs :
     locale === 'nl' ? settings?.welcomeMessageNl :
     locale === 'fr' ? settings?.welcomeMessageFr :
     settings?.welcomeMessageEn) || settings?.welcomeMessageEs || null

  const creatorState: AvatarState | null = settings?.creatorAvatarState ?? null

  const socials = (['socialInstagram', 'socialTiktok', 'socialTwitter', 'socialWebsite'] as const)
    .map(key => ({ key, url: key === 'socialInstagram' ? (settings?.[key] || DEFAULT_INSTAGRAM) : settings?.[key] }))
    .filter((s): s is { key: typeof s.key; url: string } => !!s.url)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!keyword.trim()) { onEnter(null); return }
    setStatus('loading')
    const res  = await fetch(`/api/keywords?keyword=${encodeURIComponent(keyword.trim().toUpperCase())}&collectionId=${collection.id}`)
    const data = await res.json()
    if (data.valid) {
      onEnter({ keywordId: data.keyword.id })
    } else {
      setStatus('err')
      setTimeout(() => setStatus('idle'), 2000)
    }
  }

  return (
    <div className="av-app h-screen w-full flex flex-col items-center overflow-y-auto relative">
      <TechBackdrop />

      <div className="absolute top-4 right-4 z-20">
        <LocaleSwitcher locale={locale} onChange={onLocaleChange} />
      </div>

      <div className="relative z-10 w-full max-w-sm flex flex-col items-center px-6 pt-10 pb-8 gap-6 av-stagger">

        {/* Proyecto */}
        <div className="text-center">
          <p className="av-mono text-[9px] uppercase mb-2 flex items-center justify-center gap-2" style={{ color: 'var(--av-cyan)' }}>
            <span className="av-dot" style={{ background: '#f5c25a', boxShadow: '0 0 8px #f5c25a' }} /> Avatar OS · Season 6
          </p>
          <h1 className="av-display av-glitch text-[28px] font-bold leading-none">
            CASTELLS
          </h1>
          <p className="av-display text-[11px] mt-2" style={{ color: 'var(--av-text-dim)' }}>
            Pursuit of Consciencia
          </p>
        </div>

        {/* Avatar del creador — dentro de un arco, con órbitas */}
        <div className="relative w-52 h-52 mt-4 mb-2">
          <div className="av-arch" style={{ width: '128%', top: '-22%', bottom: '-6%' }} />
          <div className="absolute -inset-4 rounded-full blur-3xl fx-breathe" style={{ background: 'radial-gradient(circle, rgba(190,58,40,0.8), rgba(245,194,90,0.35) 50%, transparent 72%)' }} />
          <div className="av-orbit" />
          <div className="av-orbit av-orbit-2" />
          <div className="fx-float w-full h-full">
            <div
              className="av-ring relative w-full h-full rounded-[34px] overflow-hidden"
              style={{ boxShadow: '0 30px 70px rgba(0,0,0,0.8), 0 0 50px rgba(232,137,43,0.25)', '--av-ring-w': '2px' } as React.CSSProperties}
            >
              {creatorState ? (
                <AvatarCanvas state={creatorState} layers={layers} assets={assets} size={800} />
              ) : (
                <div className="w-full h-full flex items-center justify-center" style={{ background: 'linear-gradient(135deg, rgba(245,194,90,0.2), rgba(232,137,43,0.15))', color: '#e8892b' }}>
                  <IconSparkles size={48} />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mensaje de bienvenida */}
        <div className="text-center space-y-1.5">
          {settings?.creatorName && (
            <p className="av-mono text-[10px] uppercase" style={{ color: '#e8892b' }}>◆ {settings.creatorName} ◆</p>
          )}
          <p className="text-sm leading-relaxed" style={{ color: 'rgba(251,243,228,0.82)' }}>
            {message ?? '✦'}
          </p>
        </div>

        {/* Redes sociales */}
        {socials.length > 0 && (
          <div className="flex flex-col items-center gap-2">
            <p className="av-mono text-[9px] uppercase" style={{ color: 'var(--av-text-dim)' }}>
              {t('followUs')}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {socials.map(s => s.key === 'socialInstagram' ? (
                <a
                  key={s.key}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Instagram ${instagramHandle(s.url) ?? ''}`}
                  className="h-9 px-3.5 rounded-full flex items-center gap-2 text-xs font-semibold text-white fx-tap"
                  style={{ background: 'linear-gradient(45deg,#f58529,#dd2a7b 45%,#8134af 75%,#515bd4)', boxShadow: '0 4px 18px rgba(221,42,123,0.4)' }}
                >
                  <InstagramIcon />
                  {instagramHandle(s.url) ?? 'Instagram'}
                </a>
              ) : (
                <a
                  key={s.key}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="av-chip w-9 h-9 rounded-full flex items-center justify-center text-base"
                >
                  {SOCIAL_ICONS[s.key]}
                </a>
              ))}
            </div>
          </div>
        )}

        {/* CTA principal */}
        <button
          onClick={() => onEnter(null)}
          className="av-btn-primary w-full h-13 py-3.5 text-sm font-semibold rounded-2xl mt-1 flex items-center justify-center gap-2"
        >
          <IconSparkles size={17} /> {t('welcomeCta')}
        </button>

        {/* Galería de la comunidad — también ahí se busca un avatar por su código */}
        <a
          href={`/${locale}/community`}
          className="av-btn-ghost w-full h-11 text-xs font-semibold rounded-2xl -mt-2 flex items-center justify-center gap-2"
        >
          <span className="av-display tracking-wide">Community of Tomorrow</span>
          <span className="av-mono text-[9px] uppercase" style={{ color: 'var(--av-text-dim)' }}>· {t('findYourAvatar')}</span>
        </a>

        {/* Palabra clave */}
        <div className="w-full av-glass rounded-2xl p-3.5">
          <p className="av-mono text-[9px] uppercase text-center mb-2.5 flex items-center justify-center gap-1.5" style={{ color: 'var(--av-text-dim)' }}>
            <IconKey size={11} /> {t('haveKeyword')}
          </p>
          <form onSubmit={handleSubmit} className="flex flex-col gap-2">
            <input
              type="text"
              value={keyword}
              onChange={e => { setKeyword(e.target.value.toUpperCase()); setStatus('idle') }}
              placeholder={t('keywordPlaceholder')}
              disabled={status === 'loading'}
              className="av-input av-mono w-full text-xs rounded-xl px-3 h-10 text-center"
              style={status === 'err' ? { borderColor: 'rgba(244,63,94,0.7)' } : undefined}
            />
            <button
              type="submit"
              disabled={status === 'loading'}
              className="av-btn-ghost w-full text-xs font-semibold h-10 rounded-xl disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              {status === 'loading' ? '…' : keyword.trim() ? <><IconUnlock size={13} /> {t('unlockExperience')}</> : <>{t('continueToBuilder')} <IconArrowRight size={13} /></>}
            </button>
          </form>
          {status === 'err' && (
            <p className="text-[10px] text-center mt-1.5" style={{ color: '#fda4af' }}>{t('wrongCode')}</p>
          )}
        </div>

        <Credits locale={locale} />

      </div>
    </div>
  )
}
