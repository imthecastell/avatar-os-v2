// Fondo animado compartido por la bienvenida y el builder: luz cálida de
// templo, polvo dorado, patrón ornamental, lluvia de chispas tipo brasa,
// linternas flotantes y viñeta.

// Pseudoaleatorio con semilla: mismas posiciones en servidor y cliente
function seeded(seed: number) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

const LANTERNS = [
  { x: '8%',  d: '19s', delay: '0s',   s: 1,    sway: '18px' },
  { x: '22%', d: '24s', delay: '6s',   s: 0.7,  sway: '-14px' },
  { x: '35%', d: '21s', delay: '12s',  s: 0.85, sway: '10px' },
  { x: '51%', d: '27s', delay: '3s',   s: 0.6,  sway: '-20px' },
  { x: '64%', d: '20s', delay: '9s',   s: 1.1,  sway: '16px' },
  { x: '77%', d: '25s', delay: '15s',  s: 0.75, sway: '-12px' },
  { x: '90%', d: '22s', delay: '1.5s', s: 0.9,  sway: '14px' },
  { x: '44%', d: '30s', delay: '18s',  s: 0.5,  sway: '8px' },
  { x: '15%', d: '23s', delay: '10s',  s: 0.55, sway: '-10px' },
  { x: '29%', d: '18s', delay: '4s',   s: 0.45, sway: '12px' },
  { x: '58%', d: '26s', delay: '13s',  s: 0.8,  sway: '-16px' },
  { x: '71%', d: '17s', delay: '7s',   s: 0.5,  sway: '9px' },
  { x: '84%', d: '29s', delay: '20s',  s: 0.65, sway: '-8px' },
  { x: '96%', d: '21s', delay: '11s',  s: 0.45, sway: '-14px' },
  { x: '3%',  d: '26s', delay: '16s',  s: 0.6,  sway: '12px' },
]

// Chispas: muchas, pequeñas, rápidas y con parpadeo
const EMBERS = (() => {
  const r = seeded(20261205)
  return Array.from({ length: 46 }, () => ({
    x:     `${(r() * 100).toFixed(1)}%`,
    z:     `${(1.5 + r() * 2.8).toFixed(1)}px`,
    d:     `${(7 + r() * 9).toFixed(1)}s`,
    delay: `${(-r() * 16).toFixed(1)}s`,   // negativo: ya hay chispas en el aire al cargar
    sway:  `${Math.round((r() - 0.5) * 120)}px`,
    f:     `${(0.18 + r() * 0.4).toFixed(2)}s`,
    hot:   r() > 0.6,
  }))
})()

// Solo CSS (transform/opacity) — no afecta el PNG exportado.
export default function TechBackdrop({ grid = true }: { grid?: boolean }) {
  return (
    <div className="av-backdrop" aria-hidden="true">
      <div className="av-blob av-blob-1" />
      <div className="av-blob av-blob-2" />
      <div className="av-blob av-blob-3" />
      <div className="av-blob av-blob-4" />
      <div className="av-stars" />
      {grid && <div className="av-grid" />}
      {EMBERS.map((e, i) => (
        <span
          key={`e${i}`}
          className="av-ember"
          style={{ '--x': e.x, '--z': e.z, '--d': e.d, '--delay': e.delay, '--sway': e.sway } as React.CSSProperties}
        >
          <span className={e.hot ? 'av-ember-core hot' : 'av-ember-core'} style={{ animationDuration: e.f }} />
        </span>
      ))}
      {LANTERNS.map((l, i) => (
        <span
          key={`l${i}`}
          className="av-lantern"
          style={{ '--x': l.x, '--d': l.d, '--delay': l.delay, '--s': l.s, '--sway': l.sway } as React.CSSProperties}
        />
      ))}
      <div className="av-vignette" />
    </div>
  )
}
