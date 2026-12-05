// Inclinación del teléfono (giroscopio / acelerómetro vía DeviceOrientation).
// En iPhone, Safari solo la entrega si el usuario da permiso y la petición
// sale de un toque — por eso enableTilt() debe llamarse dentro de un onClick.
// Los valores se suavizan y quedan en un objeto mutable que el renderer lee
// en cada cuadro (sin re-renders de React).

export const tilt = { x: 0, y: 0, active: false }   // x, y en [-1, 1]

let listening = false
let baseBeta: number | null = null
const clamp = (v: number) => Math.max(-1, Math.min(1, v))

function onOrient(e: DeviceOrientationEvent) {
  if (e.gamma == null || e.beta == null) return
  if (baseBeta === null) baseBeta = e.beta          // la postura inicial es el "centro"
  const tx = clamp(e.gamma / 28)                     // izquierda / derecha
  const ty = clamp((e.beta - baseBeta) / 28)         // adelante / atrás
  tilt.x += (tx - tilt.x) * 0.18
  tilt.y += (ty - tilt.y) * 0.18
  tilt.active = true
}

type DOEWithPermission = { requestPermission?: () => Promise<'granted' | 'denied'> }

/** Pide permiso (iOS) y empieza a escuchar. Llamar sincrónicamente en un toque. */
export function enableTilt(): Promise<boolean> {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return Promise.resolve(false)
  // Solo tiene sentido en pantallas táctiles (teléfono / tablet)
  if (!matchMedia('(pointer: coarse)').matches) return Promise.resolve(false)
  const DOE = DeviceOrientationEvent as unknown as DOEWithPermission
  const ask = typeof DOE.requestPermission === 'function'
    ? DOE.requestPermission().then(r => r === 'granted').catch(() => false)
    : Promise.resolve(true)
  return ask.then(ok => {
    if (ok && !listening) {
      baseBeta = null
      window.addEventListener('deviceorientation', onOrient)
      listening = true
    }
    return ok
  })
}
