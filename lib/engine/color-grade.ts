// Etalonaje de color de la colección. La edición TML Thailand usa los mismos
// assets que la anterior pero con un tono marrón/dorado para diferenciarla.
// Se aplica igual en la vista previa (CSS filter) y en el PNG exportado
// (misma matriz aplicada a los píxeles), así lo que se ve es lo que se baja.
// Para volver a los colores originales: GRADE = null.

export const GRADE: { sepia: number; saturate: number } | null = { sepia: 0.72, saturate: 1.35 }

/** Valor para `style.filter` en la vista previa y las miniaturas */
export const gradeCss: string | undefined = GRADE
  ? `sepia(${GRADE.sepia}) saturate(${GRADE.saturate})`
  : undefined

type M3 = [number, number, number, number, number, number, number, number, number]

// Matrices de sepia() y saturate() tal como las define la especificación
// CSS Filter Effects, para que el export coincida con la vista previa.
function sepiaM(a: number): M3 {
  const k = 1 - a
  return [
    0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k,
    0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k,
    0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k,
  ]
}
function saturateM(s: number): M3 {
  return [
    0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s,
    0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s,
    0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s,
  ]
}
function mul(a: M3, b: M3): M3 {
  const r = new Array(9).fill(0) as M3
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
    r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]
  return r
}

/** Aplica el etalonaje a un canvas ya compuesto (in place). */
export function applyGrade(canvas: HTMLCanvasElement) {
  if (!GRADE) return
  const ctx = canvas.getContext('2d')!
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const d = img.data
  const m = mul(saturateM(GRADE.saturate), sepiaM(GRADE.sepia)) // primero sepia, luego saturate
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2]
    d[i]     = m[0] * r + m[1] * g + m[2] * b
    d[i + 1] = m[3] * r + m[4] * g + m[5] * b
    d[i + 2] = m[6] * r + m[7] * g + m[8] * b
  }
  ctx.putImageData(img, 0, 0)
}
