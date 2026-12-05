'use client'

import { useEffect, useState } from 'react'
import { makeT } from '@/lib/i18n/dict'
import { normalizeCode, formatCode, type CommunityAvatar, type OwnedAvatar } from '@/lib/community'
import ExportModal from '@/components/builder/ExportModal'
import TechBackdrop from '@/components/ui/TechBackdrop'
import Credits from '@/components/builder/Credits'
import {
  IconSparkles, IconSearch, IconInstagram, IconX, IconDiscord, IconArrowLeft, IconCheck, IconClose,
} from '@/components/ui/Icons'

interface Props {
  locale:         string
  gallery:        CommunityAvatar[]
  initialCode:    string | null
  collectionName: string
  creatorName:    string | null
}

type Viewing = { imageUrl: string; name: string | null; code?: string }

export default function CommunityClient({ locale, gallery: initialGallery, initialCode, collectionName, creatorName }: Props) {
  const t = makeT(locale)
  const [gallery, setGallery]   = useState(initialGallery)
  const [codeInput, setCodeInput] = useState(initialCode ? formatCode(initialCode) : '')
  const [finding, setFinding]   = useState<'idle' | 'loading' | 'err'>('idle')
  const [mine, setMine]         = useState<OwnedAvatar | null>(null)
  const [viewing, setViewing]   = useState<Viewing | null>(null)
  const [toast, setToast]       = useState<string | null>(null)

  async function find(raw: string) {
    const code = normalizeCode(raw)
    if (!code) { setFinding('err'); return }
    setFinding('loading')
    try {
      const r = await fetch(`/api/community?code=${code}`)
      if (!r.ok) throw new Error()
      setMine(await r.json())
      setFinding('idle')
      window.history.replaceState(null, '', `/${locale}/community?code=${code}`)
    } catch {
      setMine(null)
      setFinding('err')
    }
  }

  useEffect(() => { if (initialCode) find(initialCode) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function flash(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(null), 1800)
  }

  // Al publicar / despublicar, la galería de esta página se actualiza al momento
  function onSaved(next: OwnedAvatar) {
    setMine(next)
    setGallery(g => {
      const rest = g.filter(a => a.id !== next.id)
      if (!next.published) return rest
      const entry: CommunityAvatar = {
        id: next.id, name: next.name, imageUrl: next.imageUrl,
        instagram: next.instagram, x: next.x, discord: next.discord, publishedAt: next.publishedAt,
      }
      const i = g.findIndex(a => a.id === next.id)
      if (i < 0) return [entry, ...rest]
      const copy = [...g]; copy[i] = entry; return copy
    })
  }

  return (
    <div className="av-app min-h-screen relative overflow-x-hidden">
      <TechBackdrop />

      <div className="relative z-10 max-w-5xl mx-auto px-4 lg:px-8 pt-6 pb-10 av-stagger">
        {/* Encabezado */}
        <div className="flex items-center justify-between">
          <a href={`/${locale}/builder`} className="av-chip h-9 px-3 rounded-xl flex items-center gap-1.5 text-xs">
            <IconArrowLeft size={14} /> Avatar OS
          </a>
          <a href={`/${locale}/builder`} className="av-btn-primary h-9 px-4 rounded-xl flex items-center gap-1.5 text-xs font-semibold">
            <IconSparkles size={14} /> {t('createYours')}
          </a>
        </div>

        <div className="text-center mt-8">
          <p className="av-mono text-[10px] uppercase flex items-center justify-center gap-2" style={{ color: 'var(--av-text-dim)' }}>
            <span className="av-dot" style={{ background: '#f5c25a', boxShadow: '0 0 8px #f5c25a' }} /> {collectionName}
          </p>
          <h1 className="av-display av-glitch text-[30px] lg:text-[44px] font-bold leading-tight mt-2">
            Community of Tomorrow
          </h1>
          <p className="text-xs lg:text-sm mt-2 max-w-md mx-auto" style={{ color: 'var(--av-text-dim)' }}>{t('communityIntro')}</p>
        </div>

        {/* Encuentra tu avatar */}
        <div className="av-glass rounded-2xl p-4 mt-6 max-w-md mx-auto w-full">
          <p className="av-mono text-[9px] uppercase text-center mb-2.5 flex items-center justify-center gap-1.5" style={{ color: 'var(--av-text-dim)' }}>
            <IconSearch size={11} /> {t('findYourAvatar')}
          </p>
          <form onSubmit={e => { e.preventDefault(); find(codeInput) }} className="flex gap-2">
            <input
              value={codeInput}
              onChange={e => { setCodeInput(e.target.value.toUpperCase()); setFinding('idle') }}
              placeholder={t('codePlaceholder')}
              maxLength={12}
              autoCapitalize="characters"
              className="av-input av-mono flex-1 min-w-0 text-sm tracking-widest rounded-xl px-3 h-11 text-center"
              style={finding === 'err' ? { borderColor: 'rgba(244,63,94,0.7)' } : undefined}
            />
            <button type="submit" disabled={finding === 'loading'} className="av-btn-primary h-11 px-4 rounded-xl text-xs font-semibold disabled:opacity-50">
              {finding === 'loading' ? '…' : t('search')}
            </button>
          </form>
          {finding === 'err' && <p className="text-[10px] text-center mt-2" style={{ color: '#fda4af' }}>{t('codeNotFound')}</p>}
        </div>

        {mine && (
          <OwnerPanel
            key={mine.id}
            avatar={mine}
            locale={locale}
            onView={() => mine.imageUrl && setViewing({ imageUrl: mine.imageUrl, name: mine.name, code: mine.code })}
            onSaved={onSaved}
            onClose={() => { setMine(null); setCodeInput(''); window.history.replaceState(null, '', `/${locale}/community`) }}
          />
        )}

        {/* Galería pública */}
        <div className="mt-10">
          <div className="flex items-center gap-3 mb-4">
            <span className="h-px flex-1" style={{ background: 'var(--av-line)' }} />
            <span className="av-mono text-[10px] uppercase" style={{ color: '#f5c25a' }}>◆ {t('communityShort')} · {gallery.length} ◆</span>
            <span className="h-px flex-1" style={{ background: 'var(--av-line)' }} />
          </div>

          {gallery.length === 0 ? (
            <p className="text-center text-xs py-10" style={{ color: 'var(--av-text-dim)' }}>{t('galleryEmpty')}</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {gallery.map(a => (
                <GalleryTile
                  key={a.id}
                  avatar={a}
                  onOpen={() => a.imageUrl && setViewing({ imageUrl: a.imageUrl, name: a.name })}
                  onDiscord={handle => { navigator.clipboard?.writeText(handle).catch(() => {}); flash(t('discordCopied')) }}
                />
              ))}
            </div>
          )}
        </div>

        <div className="mt-10"><Credits locale={locale} /></div>
      </div>

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] av-glass rounded-full px-4 py-2 text-xs fx-fade-in" style={{ color: '#fde6aa' }}>
          {toast}
        </div>
      )}

      {viewing && (
        <ExportModal
          dataUrl={viewing.imageUrl}
          code={viewing.code}
          presetName={viewing.name}
          hideCommunityLink
          collectionName={collectionName}
          creatorName={creatorName}
          locale={locale}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  )
}

// ── Tarjeta de la galería ─────────────────────────────────
function GalleryTile({ avatar, onOpen, onDiscord }: { avatar: CommunityAvatar; onOpen: () => void; onDiscord: (h: string) => void }) {
  return (
    <div className="av-glass rounded-2xl overflow-hidden flex flex-col">
      <button onClick={onOpen} className="relative aspect-square overflow-hidden group" aria-label={avatar.name ?? 'avatar'}>
        {avatar.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatar.imageUrl} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
        )}
        <span className="av-scan absolute inset-0 pointer-events-none" />
      </button>
      <p className="av-display text-[11px] font-semibold truncate px-2.5 pt-2" style={{ color: '#fde6aa' }}>{avatar.name ?? '◆'}</p>
      <div className="px-2.5 pt-1.5 pb-2.5 flex items-center gap-1.5 min-h-[36px]">
        {avatar.instagram && (
          <a href={`https://instagram.com/${avatar.instagram}`} target="_blank" rel="noopener noreferrer nofollow" aria-label={`Instagram @${avatar.instagram}`} className="av-chip w-7 h-7 rounded-lg flex items-center justify-center shrink-0"><IconInstagram size={13} /></a>
        )}
        {avatar.x && (
          <a href={`https://x.com/${avatar.x}`} target="_blank" rel="noopener noreferrer nofollow" aria-label={`X @${avatar.x}`} className="av-chip w-7 h-7 rounded-lg flex items-center justify-center shrink-0"><IconX size={11} /></a>
        )}
        {avatar.discord && (
          <button onClick={() => onDiscord(avatar.discord!)} title={avatar.discord} aria-label={`Discord ${avatar.discord}`} className="av-chip w-7 h-7 rounded-lg flex items-center justify-center shrink-0"><IconDiscord size={13} /></button>
        )}
      </div>
    </div>
  )
}

// ── Panel del dueño (tras buscar su código) ───────────────
function OwnerPanel({ avatar, locale, onView, onSaved, onClose }: {
  avatar: OwnedAvatar; locale: string
  onView: () => void; onSaved: (a: OwnedAvatar) => void; onClose: () => void
}) {
  const t = makeT(locale)
  const [name, setName]           = useState(avatar.name ?? '')
  const [instagram, setInstagram] = useState(avatar.instagram ?? '')
  const [x, setX]                 = useState(avatar.x ?? '')
  const [discord, setDiscord]     = useState(avatar.discord ?? '')
  const [publish, setPublish]     = useState(avatar.published)
  const [status, setStatus]       = useState<'idle' | 'saving' | 'ok' | 'err'>('idle')

  async function save() {
    setStatus('saving')
    const body: Record<string, unknown> = { code: avatar.code, name, instagram, x, discord }
    if (publish !== avatar.published) body.published = publish
    try {
      const r = await fetch('/api/community', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      if (!r.ok) throw new Error()
      const next: OwnedAvatar = await r.json()
      onSaved(next)
      setName(next.name ?? ''); setInstagram(next.instagram ?? ''); setX(next.x ?? ''); setDiscord(next.discord ?? '')
      setStatus('ok')
      setTimeout(() => setStatus('idle'), 1800)
    } catch {
      setStatus('err')
    }
  }

  const field = (icon: React.ReactNode, value: string, set: (v: string) => void, placeholder: string) => (
    <label className="flex items-center gap-2 av-input rounded-xl px-3 h-10">
      <span className="shrink-0" style={{ color: '#f5c25a' }}>{icon}</span>
      <input
        value={value}
        onChange={e => { set(e.target.value); setStatus('idle') }}
        placeholder={placeholder}
        maxLength={60}
        autoCapitalize="none"
        autoCorrect="off"
        className="bg-transparent outline-none text-xs flex-1 min-w-0"
      />
    </label>
  )

  return (
    <div className="av-glass av-ring rounded-3xl p-4 mt-5 max-w-2xl mx-auto w-full fx-fade-in relative">
      <button onClick={onClose} aria-label="✕" className="av-chip absolute top-3 right-3 w-8 h-8 rounded-xl flex items-center justify-center"><IconClose size={13} /></button>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="sm:w-56 shrink-0">
          <button onClick={onView} className="relative block w-full aspect-square rounded-2xl overflow-hidden av-ring" aria-label={t('viewCard')}>
            {avatar.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar.imageUrl} alt="" className="w-full h-full object-cover" />
            )}
            <span className="av-scan absolute inset-0 pointer-events-none" />
          </button>
          <p className="av-mono text-center text-sm font-bold tracking-widest mt-2" style={{ color: '#fde6aa' }}>{formatCode(avatar.code)}</p>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <button onClick={onView} className="av-btn-primary h-9 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1"><IconSparkles size={12} /> {t('viewCard')}</button>
            <a href={`/${locale}/builder?s=${encodeURIComponent(avatar.state)}`} className="av-btn-ghost h-9 rounded-xl text-[11px] font-semibold flex items-center justify-center text-center leading-tight px-1">{t('openInBuilder')}</a>
          </div>
        </div>

        <div className="flex-1 flex flex-col gap-2.5 min-w-0">
          <p className="av-mono text-[9px] uppercase" style={{ color: 'var(--av-text-dim)' }}>{t('avatarNameLabel')}</p>
          <input
            value={name}
            onChange={e => { setName(e.target.value); setStatus('idle') }}
            maxLength={40}
            placeholder={t('avatarNamePlaceholder')}
            className="av-input w-full text-xs rounded-xl px-3 h-10"
          />

          <p className="av-mono text-[9px] uppercase mt-1" style={{ color: 'var(--av-text-dim)' }}>{t('socialsOptional')}</p>
          {field(<IconInstagram size={14} />, instagram, setInstagram, '@instagram')}
          {field(<IconX size={12} />, x, setX, '@x')}
          {field(<IconDiscord size={14} />, discord, setDiscord, 'discord')}

          {/* Publicar */}
          <button
            onClick={() => { setPublish(p => !p); setStatus('idle') }}
            className={`mt-1 h-11 rounded-xl px-3 flex items-center gap-3 text-xs font-semibold ${publish ? 'av-ring' : ''}`}
            style={{ background: publish ? 'rgba(245,194,90,0.14)' : 'rgba(255,255,255,0.04)', border: '1px solid var(--av-line)' }}
            role="switch"
            aria-checked={publish}
          >
            <span className="relative w-9 h-5 rounded-full shrink-0 transition-colors" style={{ background: publish ? '#e8892b' : 'rgba(255,255,255,0.15)' }}>
              <span className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all" style={{ left: publish ? 18 : 2 }} />
            </span>
            <span style={{ color: publish ? '#fde6aa' : 'var(--av-text-dim)' }}>{publish ? t('publishedLabel') : t('publishInGallery')}</span>
          </button>

          <button
            onClick={save}
            disabled={status === 'saving'}
            className="av-btn-primary h-11 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {status === 'saving' ? '…' : status === 'ok' ? <><IconCheck size={14} /> {t('savedOk')}</> : t('saveChanges')}
          </button>
          {status === 'err' && <p className="text-[10px] text-center" style={{ color: '#fda4af' }}>{t('saveError')}</p>}
        </div>
      </div>
    </div>
  )
}
