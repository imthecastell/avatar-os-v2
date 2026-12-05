'use client'

import { useState } from 'react'

interface Mote { x: string; y: string; dx: string; dy: string; s: number; d: string; delay: string }

/**
 * Polvo dorado que brota del avatar y sube flotando al elegir una pieza.
 * Re-móntalo con una `key` distinta para re-dispararlo. Solo vive en la
 * vista previa; nunca toca el PNG exportado.
 */
export default function DustBurst({ count = 30 }: { count?: number }) {
  // Trayectorias calculadas una vez por montaje
  const [motes] = useState<Mote[]>(() =>
    Array.from({ length: count }, () => ({
      x:     `${15 + Math.random() * 70}%`,
      y:     `${35 + Math.random() * 50}%`,
      dx:    `${Math.round((Math.random() - 0.5) * 70)}px`,
      dy:    `${-Math.round(90 + Math.random() * 120)}px`,
      s:     0.6 + Math.random() * 1.0,
      d:     `${(1.3 + Math.random() * 1.1).toFixed(2)}s`,
      delay: `${(Math.random() * 0.35).toFixed(2)}s`,
    }))
  )

  return (
    <div className="absolute inset-0 pointer-events-none z-20" aria-hidden="true">
      {motes.map((m, i) => (
        <span
          key={i}
          className="av-dust"
          style={{
            left: m.x, top: m.y,
            '--dx': m.dx, '--dy': m.dy, '--s': m.s,
            animationDuration: m.d, animationDelay: m.delay,
          } as React.CSSProperties}
        />
      ))}
    </div>
  )
}
