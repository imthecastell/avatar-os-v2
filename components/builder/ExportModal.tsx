'use client'

import { useEffect, useRef, useState } from 'react'
import ConfettiBurst from '@/components/builder/ConfettiBurst'
import { renderFramedShare } from '@/lib/engine/share-frame'
import { makeT } from '@/lib/i18n/dict'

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 fx-fade-in"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(12px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        className="relative w-full max-w-xs rounded-3xl overflow-hidden flex flex-col fx-modal-in"
        style={{ background: '#111120', border: '1px solid rgba(255,255,255,0.08)', maxHeight: '92vh' }}
      >
        <ConfettiBurst count={28} />
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3 shrink-0">
          <div>
            <p className="text-sm font-semibold text-white">{t('exportReadyTitle')}</p>
            <p className="text-[10px] mt-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>{t('exportReadySubtitle')}</p>
          </div>
          <button
            onClick={onClose}
            className="text-lg leading-none"
            style={{ color: 'rgba(255,255,255,0.3)' }}
          >✕</button>
        </div>

        {/* Nombre del avatar — opcional, se ve reflejado en la placa dorada */}
        <div className="px-5 pb-3 shrink-0">
          <input
            type="text"
            value={nameInput}
            onChange={e => setNameInput(e.target.value)}
            placeholder={t('avatarNamePlaceholder')}
            maxLength={40}
            className="w-full text-xs rounded-xl px-3 py-2 border focus:outline-none focus:border-violet-500 transition-colors"
            style={{ background: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)', color: 'white' }}
          />
        </div>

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

        {/* Actions — en móvil compartir es la acción principal (abre Instagram, WhatsApp, LINE…) */}
        <div className="p-4 space-y-2 shrink-0">
          {canShare && (
            <button
              onClick={handleShare}
              className="w-full text-sm font-semibold py-3 rounded-xl transition-all fx-tap"
              style={{ background: 'linear-gradient(135deg,#6d28d9,#9333ea)', color: 'white' }}
            >
              ↗ {t('share')}
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleDownloadPfp}
              className="text-sm font-medium py-2.5 rounded-xl transition-all fx-tap"
              style={canShare
                ? { background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.8)' }
                : { background: 'linear-gradient(135deg,#6d28d9,#9333ea)', color: 'white', fontWeight: 600 }}
            >
              {t('saveImage')}
            </button>
            <button
              onClick={handleDownloadSocial}
              className="text-sm font-medium py-2.5 rounded-xl transition-all fx-tap"
              style={{ background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.8)' }}
            >
              {t('saveFramed')}
            </button>
          </div>
        </div>
      </div>

      <a ref={linkRef} className="hidden" />
    </div>
  )
}
