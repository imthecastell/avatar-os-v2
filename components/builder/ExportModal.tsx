'use client'

import { useEffect, useRef, useState } from 'react'
import { makeT } from '@/lib/i18n/dict'
import { IconDownload, IconClose, IconSparkles } from '@/components/ui/Icons'
import { createReveal, type RevealPlayer, REVEAL_W, REVEAL_H } from '@/lib/engine/reveal-clip'
import { enableTilt } from '@/lib/engine/tilt'
import type { RevealLayers } from '@/components/builder/AvatarStage'
import { formatCode } from '@/lib/community'

interface Props {
  dataUrl:       string
  layers?:       RevealLayers   // capas para el parallax de la carta
  code?:         string         // código del avatar (Community of Tomorrow)
  presetName?:   string | null  // si viene, la carta usa este nombre y no se pide
  hideCommunityLink?: boolean
  shareUrl?:     string
  collectionName: string        // ej. "Castells S6"
  creatorName:    string | null // ej. "Castell"
  locale:         string
  onClose:        () => void
}

/**
 * Modal final: la carta del avatar aparece boca abajo; al tocarla se voltea
 * (y se graba el reveal en video). Después el video queda en bucle y
 * aparecen las descargas: imagen PNG y video del reveal.
 */
export default function ExportModal({ dataUrl, layers, code, presetName, hideCommunityLink, collectionName, creatorName, locale, onClose }: Props) {
  const t = makeT(locale)
  const linkRef                     = useRef<HTMLAnchorElement>(null)
  const canvasRef                   = useRef<HTMLCanvasElement>(null)
  const playerRef                   = useRef<RevealPlayer | null>(null)
  const [nameInput, setNameInput]   = useState('')
  const [avatarName, setAvatarName] = useState('') // con debounce — la carta se re-prepara al terminar de escribir
  const [phase, setPhase]           = useState<'loading' | 'ready' | 'asking' | 'playing' | 'done'>('loading')
  const [clip, setClip]             = useState<{ url: string; name: string } | null>(null)
  const [live, setLive]             = useState(false)   // vitrina con inclinación (en vez del video en bucle)
  const [copied, setCopied]         = useState(false)
  const askName                     = presetName === undefined

  useEffect(() => {
    const id = setTimeout(() => setAvatarName(nameInput.trim()), 400)
    return () => clearTimeout(id)
  }, [nameInput])

  // Carta: "{nombre del avatar}" arriba, "{colección} by {creador}" abajo
  const shownName = askName ? avatarName : (presetName ?? '')
  const title    = shownName || collectionName
  const subtitle = shownName
    ? (creatorName ? `${collectionName} by ${creatorName}` : collectionName)
    : (creatorName ? `By ${creatorName}` : 'Original')

  // Prepara la carta boca abajo (y la vuelve a preparar si cambia el nombre
  // antes de revelarla)
  useEffect(() => {
    if (phase === 'asking' || phase === 'playing' || phase === 'done' || !canvasRef.current) return
    let cancelled = false
    let player: RevealPlayer | null = null
    createReveal(canvasRef.current, dataUrl, { title, subtitle, layers }).then(p => {
      player = p
      if (cancelled) { p.dispose(); return }
      playerRef.current = p
      setPhase('ready')
    })
    return () => { cancelled = true; player?.dispose() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataUrl, title, subtitle])

  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip.url) }, [clip])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function reveal() {
    if (phase !== 'ready' || !playerRef.current) return
    // El permiso de movimiento (iPhone) debe pedirse dentro del toque, y la
    // carta espera la respuesta: si se voltease mientras el aviso de Safari
    // está encima, el reveal pasaría por detrás sin que se vea.
    setPhase('asking')
    const tiltOk = await enableTilt()
    setPhase('playing')
    // El nombre que se escribió queda guardado con el código
    if (code && askName && avatarName) {
      fetch('/api/community', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, name: avatarName }) }).catch(() => {})
    }
    const result = await playerRef.current.play()
    if (result) setClip({ url: URL.createObjectURL(result.blob), name: `avatar-reveal-${Date.now()}.${result.ext}` })
    // Con movimiento: la carta queda en vivo y se inclina con el teléfono.
    // Sin él: el video del reveal en bucle.
    if (tiltOk) { playerRef.current.showcase(); setLive(true) }
    setPhase('done')
  }

  function downloadUrl(url: string, filename: string) {
    const link    = linkRef.current!
    link.href     = url
    link.download = filename
    link.click()
  }

  return (
    <div
      className="av-app fixed inset-0 z-50 flex items-center justify-center sm:p-4 fx-fade-in"
      style={{ background: 'rgba(14,5,6,0.78)', backdropFilter: 'blur(14px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        // Teléfono: pantalla completa (sin franjas a los lados). Escritorio: tarjeta flotante.
        className="av-glass av-ring relative w-full h-[100dvh] rounded-none sm:h-[min(92vh,880px)] sm:max-w-sm sm:rounded-3xl overflow-hidden flex flex-col fx-modal-in"
        style={{ boxShadow: '0 30px 80px rgba(0,0,0,0.7), 0 0 60px rgba(232,137,43,0.18)' }}
      >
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

        {/* Nombre del avatar — opcional, aparece en la carta; solo antes de revelar */}
        {askName && (phase === 'loading' || phase === 'ready') && (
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
        )}

        {/* Carta: canvas en vivo hasta terminar; luego el video en bucle */}
        {/* El lienzo 9:16 cubre todo el espacio libre; solo se recorta fondo
            arriba/abajo, la carta queda siempre completa */}
        <div className="flex-1 min-h-0 overflow-hidden relative" style={{ background: '#180a0c' }}>
          <canvas
            ref={canvasRef}
            width={REVEAL_W} height={REVEAL_H}
            className="absolute inset-0 w-full h-full"
            style={{ objectFit: 'cover', objectPosition: '50% 42%', display: clip && !live ? 'none' : 'block', background: '#180a0c' }}
          />
          {clip && !live && (
            <video src={clip.url} autoPlay loop muted playsInline className="absolute inset-0 w-full h-full fx-fade-in" style={{ objectFit: 'cover', objectPosition: '50% 42%', background: '#180a0c' }} />
          )}

          {live && (
            <p className="absolute top-3 left-0 right-0 text-center av-mono text-[9px] uppercase fx-fade-in pointer-events-none" style={{ color: '#fde6aa' }}>
              ✦ {t('tiltHint')} ✦
            </p>
          )}

          {phase === 'ready' && (
            <button
              onClick={reveal}
              aria-label={t('tapToReveal')}
              className="absolute inset-0 flex items-end justify-center pb-[14%] fx-fade-in"
            >
              <span className="av-btn-primary av-reveal-hint h-11 px-5 rounded-full text-sm font-semibold flex items-center gap-2">
                <IconSparkles size={16} /> {t('tapToReveal')}
              </span>
            </button>
          )}
        </div>

        {/* Código del avatar — para volver a verlo y publicarlo en la galería */}
        {phase === 'done' && code && (
          <div className="px-4 pt-3 shrink-0 flex items-center gap-2 fx-fade-in">
            <button
              onClick={() => { navigator.clipboard?.writeText(formatCode(code)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }).catch(() => {}) }}
              className="av-chip flex-1 h-10 rounded-xl flex items-center justify-center gap-2"
              title={t('copyCode')}
            >
              <span className="av-mono text-[9px] uppercase" style={{ color: 'var(--av-text-dim)' }}>{copied ? t('copied') : t('yourCode')}</span>
              <span className="av-mono text-sm font-bold tracking-widest" style={{ color: '#fde6aa' }}>{formatCode(code)}</span>
            </button>
            {!hideCommunityLink && (
              <a
                href={`/${locale}/community?code=${code}`}
                className="av-btn-ghost h-10 px-3 rounded-xl text-[11px] font-semibold flex items-center whitespace-nowrap"
              >{t('communityShort')} →</a>
            )}
          </div>
        )}
        {phase === 'done' && code && !hideCommunityLink && (
          <p className="px-5 pt-1.5 text-[9px] text-center leading-snug" style={{ color: 'var(--av-text-dim)' }}>{t('codeHint')}</p>
        )}

        {/* Descargas — aparecen cuando termina el reveal */}
        {phase === 'done' && (
          <div className="p-4 grid grid-cols-2 gap-2 shrink-0 av-stagger">
            <button
              onClick={() => downloadUrl(dataUrl, `avatar-pfp-${Date.now()}.png`)}
              className="av-btn-ghost text-xs font-semibold h-11 rounded-xl flex items-center justify-center gap-1.5"
            >
              <IconDownload size={14} /> {t('downloadImage')}
            </button>
            <button
              onClick={() => clip && downloadUrl(clip.url, clip.name)}
              disabled={!clip}
              className="av-btn-primary text-xs font-semibold h-11 rounded-xl flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <IconDownload size={14} /> {t('downloadReveal')}
            </button>
          </div>
        )}
      </div>

      <a ref={linkRef} className="hidden" />
    </div>
  )
}
