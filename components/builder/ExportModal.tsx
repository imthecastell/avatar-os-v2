'use client'

import { useEffect, useRef, useState } from 'react'
import ConfettiBurst from '@/components/builder/ConfettiBurst'
import { renderFramedShare } from '@/lib/engine/share-frame'
import { makeT } from '@/lib/i18n/dict'
import { IconShare, IconDownload, IconFrameImg, IconClose, IconSparkles, IconReset } from '@/components/ui/Icons'
import { pickVideoMime, recordReveal, REVEAL_W, REVEAL_H } from '@/lib/engine/reveal-clip'

interface Props {
  dataUrl:       string
  shareUrl?:     string
  collectionName: string        // ej. "Castells S6"
  creatorName:    string | null // ej. "Castell"
  locale:         string
  onClose:        () => void
}

export default function ExportModal({ dataUrl, collectionName, creatorName, locale, onClose }: Props) {
  const t = makeT(locale)
  const linkRef                     = useRef<HTMLAnchorElement>(null)
  const [framedUrl, setFramedUrl]   = useState<string | null>(null)
  const [nameInput, setNameInput]   = useState('')
  const [avatarName, setAvatarName] = useState('') // versión con debounce — evita re-renderizar la placa en cada tecla

  useEffect(() => {
    const id = setTimeout(() => setAvatarName(nameInput.trim()), 400)
    return () => clearTimeout(id)
  }, [nameInput])

  // Placa: "{nombre del avatar}" arriba, "{colección} by {creador}" abajo —
  // ej. "Luis58" / "Castells S6 by Castell". Sin nombre, se ve como antes
  // (colección arriba, creador o "Original" abajo).
  const title    = avatarName || collectionName
  const subtitle = avatarName
    ? (creatorName ? `${collectionName} by ${creatorName}` : collectionName)
    : (creatorName ? `By ${creatorName}` : 'Original')

  // La versión enmarcada tarda un frame en componerse (carga la imagen en
  // un <img> interno) — mientras tanto se muestra el PNG plano de respaldo.
  useEffect(() => {
    let cancelled = false
    renderFramedShare(dataUrl, { title, subtitle }).then(url => {
      if (!cancelled) setFramedUrl(url)
    })
    return () => { cancelled = true }
  }, [dataUrl, title, subtitle])

  const shareImageUrl = framedUrl ?? dataUrl

  function downloadUrl(url: string, filename: string) {
    const link    = linkRef.current!
    link.href     = url
    link.download = filename
    link.click()
  }

  function handleDownloadSocial() { downloadUrl(shareImageUrl, `avatar-social-${Date.now()}.png`) }
  function handleDownloadPfp()    { downloadUrl(dataUrl,       `avatar-pfp-${Date.now()}.png`) }

  const [canShare, setCanShare] = useState(false)
  useEffect(() => { setCanShare(typeof navigator !== 'undefined' && 'share' in navigator) }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function handleShare() {
    const blob = await (await fetch(shareImageUrl)).blob()
    const file = new File([blob], 'avatar.png', { type: 'image/png' })
    try {
      if (navigator.canShare && !navigator.canShare({ files: [file] })) { handleDownloadSocial(); return }
      await navigator.share({ title: t('myAvatarShareTitle'), files: [file] })
    } catch (e) {
      // AbortError = el usuario cerró el menú de compartir; no es un fallo
      if ((e as Error).name !== 'AbortError') handleDownloadSocial()
    }
  }

  // ── Reveal en video (carta que se voltea) ─────────────
  const [mode, setMode]           = useState<'image' | 'reveal'>('image')
  const [canReveal, setCanReveal] = useState(false)
  const [clip, setClip]           = useState<{ url: string; file: File } | null>(null)
  const [progress, setProgress]   = useState<number | null>(null)
  const revealCanvas              = useRef<HTMLCanvasElement>(null)
  useEffect(() => { setCanReveal(!!pickVideoMime()) }, [])
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip.url) }, [clip])

  async function makeReveal() {
    if (!revealCanvas.current || progress !== null) return
    setClip(null)
    setProgress(0)
    try {
      const { blob, ext, mime } = await recordReveal(
        revealCanvas.current, dataUrl,
        { title, subtitle, footer: window.location.host },
        p => setProgress(p),
      )
      const file = new File([blob], `avatar-reveal-${Date.now()}.${ext}`, { type: mime })
      setClip({ url: URL.createObjectURL(blob), file })
    } finally {
      setProgress(null)
    }
  }

  // Al abrir la pestaña Reveal se graba sola la primera vez
  useEffect(() => {
    if (mode === 'reveal' && !clip && progress === null) makeReveal()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  async function shareClip() {
    if (!clip) return
    try {
      if (navigator.canShare && !navigator.canShare({ files: [clip.file] })) { downloadUrl(clip.url, clip.file.name); return }
      await navigator.share({ title: t('myAvatarShareTitle'), files: [clip.file] })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') downloadUrl(clip.url, clip.file.name)
    }
  }

  return (
    <div
      className="av-app fixed inset-0 z-50 flex items-center justify-center p-4 fx-fade-in"
      style={{ background: 'rgba(14,5,6,0.78)', backdropFilter: 'blur(14px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        className="av-glass av-ring relative w-full max-w-xs rounded-3xl overflow-hidden flex flex-col fx-modal-in"
        style={{ maxHeight: '92vh', boxShadow: '0 30px 80px rgba(0,0,0,0.7), 0 0 60px rgba(232,137,43,0.18)' }}
      >
        <ConfettiBurst count={28} />
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3 shrink-0">
          <div>
            <p className="av-display text-sm font-bold flex items-center gap-1.5"><IconSparkles size={15} style={{ color: '#e8892b' }} /> <span className="av-grad-text">{t('exportReadyTitle')}</span></p>
            <p className="av-mono text-[9px] mt-1 uppercase" style={{ color: 'var(--av-text-dim)' }}>{t('exportReadySubtitle')}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="✕"
            className="av-chip w-8 h-8 rounded-xl flex items-center justify-center"
          ><IconClose size={14} /></button>
        </div>

        {/* Nombre del avatar — opcional, se ve reflejado en la placa dorada */}
        <div className="px-5 pb-3 shrink-0">
          <input
            type="text"
            value={nameInput}
            onChange={e => setNameInput(e.target.value)}
            placeholder={t('avatarNamePlaceholder')}
            maxLength={40}
            className="av-input w-full text-xs rounded-xl px-3 h-10"
          />
        </div>

        {canReveal && (
          <div className="px-5 pb-3 shrink-0">
            <div className="grid grid-cols-2 p-1 rounded-xl" style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--av-line)' }}>
              {(['image', 'reveal'] as const).map(m => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  aria-pressed={mode === m}
                  className="h-8 rounded-lg text-xs font-semibold transition-all fx-tap"
                  style={mode === m
                    ? { background: 'linear-gradient(120deg, rgba(245,194,90,0.25), rgba(232,137,43,0.3))', color: '#fde6aa', boxShadow: 'inset 0 0 0 1px rgba(245,194,90,0.4)' }
                    : { color: 'var(--av-text-dim)' }}
                >
                  {m === 'image' ? t('tabImage') : `✦ ${t('tabReveal')}`}
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === 'reveal' ? (
          <div className="flex-1 min-h-0 overflow-y-auto relative">
            {/* Mientras graba se ve el canvas en vivo; luego el video en bucle */}
            <canvas
              ref={revealCanvas}
              width={REVEAL_W} height={REVEAL_H}
              className="w-full"
              style={{ aspectRatio: '9/16', display: clip ? 'none' : 'block', background: '#180a0c' }}
            />
            {clip && (
              <video src={clip.url} autoPlay loop muted playsInline className="w-full" style={{ aspectRatio: '9/16', background: '#180a0c' }} />
            )}
            {progress !== null && (
              <div className="absolute left-4 right-4 bottom-4 av-glass rounded-xl px-3 py-2">
                <p className="av-mono text-[9px] uppercase mb-1.5" style={{ color: '#fde6aa' }}>{t('revealMaking')}</p>
                <div className="h-1 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.1)' }}>
                  <div className="h-full rounded-full" style={{ width: `${Math.round(progress * 100)}%`, background: 'var(--av-grad)' }} />
                </div>
              </div>
            )}
          </div>
        ) : (
        <>
        {/* Preview — con scroll propio: la versión enmarcada es 9:16 y en
            pantallas bajas (ej. iPhone SE) no siempre cabe entera junto con
            los botones de abajo */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={shareImageUrl}
            alt="Avatar preview"
            className="w-full object-contain"
            style={{ aspectRatio: framedUrl ? '9/16' : '1/1', background: 'rgba(255,255,255,0.03)' }}
          />
        </div>
        </>
        )}

        {/* Actions — en móvil compartir es la acción principal (abre Instagram, WhatsApp, LINE…) */}
        {mode === 'reveal' ? (
        <div className="p-4 space-y-2 shrink-0">
          {canShare && (
            <button
              onClick={shareClip}
              disabled={!clip}
              className="av-btn-primary w-full text-sm font-semibold h-12 rounded-2xl flex items-center justify-center gap-2 disabled:cursor-wait"
            >
              <IconShare size={16} /> {t('shareVideo')}
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => clip && downloadUrl(clip.url, clip.file.name)}
              disabled={!clip}
              className={`${canShare ? 'av-btn-ghost' : 'av-btn-primary font-semibold'} text-xs font-medium h-10 rounded-xl flex items-center justify-center gap-1.5 disabled:opacity-50`}
            >
              <IconDownload size={14} /> {t('saveVideo')}
            </button>
            <button
              onClick={makeReveal}
              disabled={progress !== null}
              className="av-btn-ghost text-xs font-medium h-10 rounded-xl flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <IconReset size={14} /> {t('redoReveal')}
            </button>
          </div>
        </div>
        ) : (
        <div className="p-4 space-y-2 shrink-0">
          {canShare && (
            <button
              onClick={handleShare}
              className="av-btn-primary w-full text-sm font-semibold h-12 rounded-2xl flex items-center justify-center gap-2"
            >
              <IconShare size={16} /> {t('share')}
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleDownloadPfp}
              className={`${canShare ? 'av-btn-ghost' : 'av-btn-primary font-semibold'} text-xs font-medium h-10 rounded-xl flex items-center justify-center gap-1.5`}
            >
              <IconDownload size={14} /> {t('saveImage')}
            </button>
            <button
              onClick={handleDownloadSocial}
              className="av-btn-ghost text-xs font-medium h-10 rounded-xl flex items-center justify-center gap-1.5"
            >
              <IconFrameImg size={14} /> {t('saveFramed')}
            </button>
          </div>
        </div>
        )}
      </div>

      <a ref={linkRef} className="hidden" />
    </div>
  )
}
