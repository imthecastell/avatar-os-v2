'use client'

import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { LOCALE_META, type Locale } from '@/lib/i18n/dict'
import { IconGlobe } from '@/components/ui/Icons'

export default function LocaleSwitcher({ locale, onChange }: { locale: string; onChange: (l: string) => void }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos]   = useState({ top: 0, right: 0 })
  const btnRef = useRef<HTMLButtonElement>(null)
  const current = LOCALE_META[locale as Locale] ?? LOCALE_META.es

  function toggle() {
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect()
      setPos({ top: r.bottom + 4, right: window.innerWidth - r.right })
    }
    setOpen(v => !v)
  }

  return (
    <div className="relative">
      <button
        ref={btnRef}
        onClick={toggle}
        aria-label={current.label}
        className="av-chip h-8 px-2 rounded-xl flex items-center gap-1 text-[10px] av-mono uppercase"
      >
        <IconGlobe size={14} /> {locale}
      </button>
      {/* Portal directo a <body> — evita quedar atrapado detrás del canvas del
          avatar o cualquier otro ancestro con su propio stacking context. */}
      {open && typeof document !== 'undefined' && createPortal(
        <>
          <div className="fixed inset-0 z-[999]" onClick={() => setOpen(false)} />
          <div
            className="fixed rounded-2xl overflow-hidden z-[1000] fx-modal-in av-glass p-1"
            style={{ top: pos.top, right: pos.right, minWidth: 150, fontFamily: "'Space Grotesk', sans-serif", boxShadow: '0 20px 50px rgba(0,0,0,0.6)' }}
          >
            {(Object.keys(LOCALE_META) as Locale[]).map(l => (
              <button
                key={l}
                onClick={() => { onChange(l); setOpen(false) }}
                className="w-full text-left text-xs px-3 py-2 rounded-xl flex items-center gap-2 fx-tap"
                style={{
                  background: l === locale ? 'linear-gradient(90deg, rgba(45,212,191,0.18), rgba(233,185,73,0.12))' : 'transparent',
                  color: l === locale ? '#99f6e4' : 'rgba(245,232,210,0.7)',
                }}
              >
                <span>{LOCALE_META[l].flag}</span> {LOCALE_META[l].label}
              </button>
            ))}
          </div>
        </>,
        document.body
      )}
    </div>
  )
}
