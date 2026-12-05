'use client'

import { useId } from 'react'
import { makeT } from '@/lib/i18n/dict'

export interface Swatch { hex: string; fantasy?: boolean; name?: string }

interface Props {
  label:    string
  value:    string | undefined
  swatches: Swatch[]
  onChange: (hex: string) => void
  locale:   string
  /** Tamaño de las muestras — piel y cabello van más grandes que el resto */
  size?:    'md' | 'lg'
}

const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase()

/**
 * Selector de color unificado: paleta básica (naturales + fantasía) y un
 * botón arcoíris al final para elegir cualquier color con el selector nativo.
 */
export default function ColorSwatchPicker({ label, value, swatches, onChange, locale, size = 'md' }: Props) {
  const t = makeT(locale)
  const inputId = useId()
  const natural = swatches.filter(s => !s.fantasy)
  const fantasy = swatches.filter(s => s.fantasy)
  const isCustom = !!value && !swatches.some(s => same(s.hex, value))
  const current = swatches.find(s => same(s.hex, value))
  const dim = size === 'lg' ? 'w-10 h-10' : 'w-9 h-9'

  const renderSwatch = (s: Swatch) => {
    const active = same(value, s.hex)
    return (
      <button
        key={s.hex}
        type="button"
        onClick={() => onChange(s.hex)}
        aria-label={s.name ?? s.hex}
        aria-pressed={active}
        title={s.name ?? s.hex}
        className={`${dim} rounded-full relative fx-tap shrink-0 transition-transform`}
        style={{
          background: s.hex,
          outline: active ? '2px solid #f5c25a' : '1px solid rgba(255,255,255,0.18)',
          boxShadow: active ? `0 0 16px ${s.hex}, 0 0 8px rgba(245,194,90,0.6)` : 'inset 0 -3px 6px rgba(0,0,0,0.25), inset 0 2px 4px rgba(255,255,255,0.25)',
          outlineOffset: active ? 3 : 0,
          transform: active ? 'scale(1.1)' : undefined,
        }}
      >
        {active && <Check dark={isLight(s.hex)} />}
      </button>
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2.5">
        <p className="av-mono text-[10px] font-semibold uppercase" style={{ color: '#e8892b' }}>◆ {label}</p>
        <span className="av-mono flex items-center gap-1.5 text-[9px] px-2 h-6 rounded-full" style={{ color: 'var(--av-text-dim)', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--av-line)' }}>
          <span className="w-3.5 h-3.5 rounded-full" style={{ background: value ?? 'transparent', border: '1px solid rgba(255,255,255,0.25)' }} />
          {current?.name ?? (isCustom ? t('customColor') : '')}
        </span>
      </div>

      <div className="flex flex-wrap gap-2.5 items-center">
        {natural.map(renderSwatch)}
      </div>

      {fantasy.length > 0 && (
        <>
          <p className="av-mono text-[9px] font-semibold uppercase mt-3.5 mb-2" style={{ color: '#e8789a' }}>
            ✦ {t('fantasy')}
          </p>
          <div className="flex flex-wrap gap-2.5 items-center">
            {fantasy.map(renderSwatch)}
          </div>
        </>
      )}

      <label
        htmlFor={inputId}
        className="mt-3 inline-flex items-center gap-2.5 cursor-pointer fx-tap"
      >
        <span
          className={`${dim} rounded-full relative shrink-0 flex items-center justify-center`}
          style={{
            background: isCustom ? value : 'conic-gradient(#ef4444,#f59e0b,#eab308,#22c55e,#06b6d4,#3b82f6,#8b5cf6,#ec4899,#ef4444)',
            outline: isCustom ? '2px solid #f5c25a' : '1px solid rgba(255,255,255,0.18)',
            boxShadow: isCustom ? '0 0 16px rgba(245,194,90,0.6)' : '0 0 14px rgba(232,137,43,0.25)',
            outlineOffset: isCustom ? 3 : 0,
          }}
        >
          {isCustom
            ? <Check dark={isLight(value!)} />
            : <span className="w-4 h-4 rounded-full flex items-center justify-center text-[11px] font-bold" style={{ background: 'rgba(24,10,12,0.85)', color: 'white' }}>+</span>}
        </span>
        <span className="text-[11px] font-medium" style={{ color: 'var(--av-text-dim)' }}>{t('customColor')}</span>
        <input
          id={inputId}
          type="color"
          value={value && /^#[0-9a-f]{6}$/i.test(value) ? value : '#888888'}
          onChange={e => onChange(e.target.value)}
          className="sr-only"
        />
      </label>
    </div>
  )
}

function isLight(hex: string): boolean {
  const n = parseInt(hex.replace('#', ''), 16)
  if (Number.isNaN(n)) return false
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  return (r * 299 + g * 587 + b * 114) / 1000 > 160
}

function Check({ dark }: { dark: boolean }) {
  return (
    <svg className="absolute inset-0 m-auto w-4 h-4" viewBox="0 0 20 20" fill={dark ? '#111' : '#fff'}>
      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
    </svg>
  )
}
