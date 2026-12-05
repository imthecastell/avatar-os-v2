// Fondo animado compartido por la bienvenida y el builder: luz cálida de
// templo, polvo dorado, patrón ornamental, linternas flotantes y viñeta.

// Posiciones fijas (no aleatorias) para que servidor y cliente coincidan
const LANTERNS = [
  { x: '8%',  d: '19s', delay: '0s',   s: 1,    sway: '18px' },
  { x: '22%', d: '24s', delay: '6s',   s: 0.7,  sway: '-14px' },
  { x: '35%', d: '21s', delay: '12s',  s: 0.85, sway: '10px' },
  { x: '51%', d: '27s', delay: '3s',   s: 0.6,  sway: '-20px' },
  { x: '64%', d: '20s', delay: '9s',   s: 1.1,  sway: '16px' },
  { x: '77%', d: '25s', delay: '15s',  s: 0.75, sway: '-12px' },
  { x: '90%', d: '22s', delay: '1.5s', s: 0.9,  sway: '14px' },
  { x: '44%', d: '30s', delay: '18s',  s: 0.5,  sway: '8px' },
]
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
      {LANTERNS.map((l, i) => (
        <span
          key={i}
          className="av-lantern"
          style={{ '--x': l.x, '--d': l.d, '--delay': l.delay, '--s': l.s, '--sway': l.sway } as React.CSSProperties}
        />
      ))}
      <div className="av-vignette" />
    </div>
  )
}
