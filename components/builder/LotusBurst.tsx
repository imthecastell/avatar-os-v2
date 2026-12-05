'use client'

import { useState } from 'react'

/** Duración total de la animación (ms) — el builder espera esto antes del modal */
export const LOTUS_MS = 2300

// Pétalos del loto en un espacio de 200×200 centrado en (0,0), y hacia abajo
// positivo. Cada pétalo: base, punta y ancho máximo.
const PETALS: { b: [number, number]; t: [number, number]; w: number; n: number }[] = [
  { b: [0, 40],  t: [0, -78],   w: 26, n: 22 },  // central
  { b: [0, 40],  t: [-46, -52], w: 22, n: 16 },  // internos
  { b: [0, 40],  t: [46, -52],  w: 22, n: 16 },
  { b: [0, 40],  t: [-82, -12], w: 18, n: 14 },  // externos
  { b: [0, 40],  t: [82, -12],  w: 18, n: 14 },
  { b: [0, 40],  t: [-70, 34],  w: 12, n: 9 },   // base
  { b: [0, 40],  t: [70, 34],   w: 12, n: 9 },
]

function lotusPoints(): [number, number][] {
  const pts: [number, number][] = []
  for (const p of PETALS) {
    const dx = p.t[0] - p.b[0], dy = p.t[1] - p.b[1]
    const len = Math.hypot(dx, dy)
    const px = -dy / len, py = dx / len   // perpendicular
    for (let i = 0; i <= p.n; i++) {
      const t = i / p.n
      const bulge = p.w * Math.pow(Math.sin(Math.PI * t), 0.75)
      for (const side of [-1, 1]) {
        if (side === 1 && (i === 0 || i === p.n)) continue
        pts.push([p.b[0] + dx * t + px * bulge * side, p.b[1] + dy * t + py * bulge * side])
      }
    }
  }
  // brillo en el centro de la flor
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    pts.push([Math.cos(a) * 8, 22 + Math.sin(a) * 5])
  }
  return pts
}

/**
 * Chispas que vuelan desde abajo y se juntan formando una flor de loto sobre
 * el avatar; luego la flor late y se desvanece. Montar con `key` nueva para
 * re-dispararla.
 */
export default function LotusBurst() {
  const [sparks] = useState(() =>
    lotusPoints().map(([tx, ty]) => {
      const a = Math.random() * Math.PI * 2
      const r = 70 + Math.random() * 60
      return {
        // unidades: % del ancho del contenedor (cqw); el loto ocupa ~80%
        sx: (Math.cos(a) * r * 0.5).toFixed(1),
        sy: (60 + Math.abs(Math.sin(a)) * r * 0.4).toFixed(1),
        tx: (tx * 0.4).toFixed(1),
        ty: (ty * 0.4).toFixed(1),
        delay: `${(Math.random() * 0.45).toFixed(2)}s`,
        z: (0.6 + Math.random() * 0.8).toFixed(2),
      }
    })
  )

  return (
    <div className="av-lotus" aria-hidden="true">
      <div className="av-lotus-glow" />
      {sparks.map((s, i) => (
        <span
          key={i}
          className="av-lotus-p"
          style={{ '--sx': s.sx, '--sy': s.sy, '--tx': s.tx, '--ty': s.ty, '--z': s.z, animationDelay: s.delay } as React.CSSProperties}
        />
      ))}
    </div>
  )
}
