// Fondo animado compartido por la bienvenida y el builder: aurora de color,
// estrellas, rejilla en perspectiva que avanza y una viñeta para dar foco.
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
      <div className="av-vignette" />
    </div>
  )
}
