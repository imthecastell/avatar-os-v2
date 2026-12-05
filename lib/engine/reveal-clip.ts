// Clip "reveal" para redes: una carta coleccionable flota sobre un fondo de
// templo con chispas, se voltea con un estallido de brasas y revela el avatar
// con un brillo holográfico. Se dibuja en un <canvas> y se graba en el
// navegador con MediaRecorder (MP4 si el navegador lo soporta, si no WebM).
// Formato vertical 9:16 — listo para historias, reels y TikTok.

import { tilt } from '@/lib/engine/tilt'
import type { RevealLayers } from '@/components/builder/AvatarStage'

export const REVEAL_W = 720
export const REVEAL_H = 1280
export const REVEAL_SECONDS = 6.6

const CW = 530, CH = 742          // carta 5:7
const FLIP_START = 2.0, FLIP_END = 2.9
/** Al tocar, el video arranca aquí: carta ya visible y flotando, volteo a 0.8 s */
const PLAY_FROM = 1.2

export function pickVideoMime(): { mime: string; ext: string } | null {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return null
  if (!('captureStream' in HTMLCanvasElement.prototype)) return null
  const options = [
    { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ]
  return options.find(o => MediaRecorder.isTypeSupported(o.mime)) ?? null
}

// ── easing ────────────────────────────────────────────────
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
const easeOutBack = (x: number) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2)
const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    // Imágenes de Storage (galería): sin esto el canvas queda "manchado" y no se puede grabar
    if (!src.startsWith('data:') && !src.startsWith('blob:')) img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function goldGradient(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  g.addColorStop(0, '#7a5a1f')
  g.addColorStop(0.25, '#f6e4ab')
  g.addColorStop(0.5, '#c8963a')
  g.addColorStop(0.75, '#fff1c4')
  g.addColorStop(1, '#8a6420')
  return g
}

// Mismos pétalos que el loto de chispas del builder
const PETALS: { b: [number, number]; t: [number, number]; w: number }[] = [
  { b: [0, 40], t: [0, -78], w: 26 },
  { b: [0, 40], t: [-46, -52], w: 22 }, { b: [0, 40], t: [46, -52], w: 22 },
  { b: [0, 40], t: [-82, -12], w: 18 }, { b: [0, 40], t: [82, -12], w: 18 },
  { b: [0, 40], t: [-70, 34], w: 12 },  { b: [0, 40], t: [70, 34], w: 12 },
]

function drawLotus(ctx: CanvasRenderingContext2D, scale: number) {
  ctx.beginPath()
  for (const p of PETALS) {
    const [bx, by] = [p.b[0] * scale, p.b[1] * scale]
    const [tx, ty] = [p.t[0] * scale, p.t[1] * scale]
    const dx = tx - bx, dy = ty - by, len = Math.hypot(dx, dy)
    const px = -dy / len, py = dx / len
    const mx = (bx + tx) / 2, my = (by + ty) / 2
    const k = p.w * scale * 1.5
    ctx.moveTo(bx, by)
    ctx.quadraticCurveTo(mx + px * k, my + py * k, tx, ty)
    ctx.quadraticCurveTo(mx - px * k, my - py * k, bx, by)
  }
}

interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number }

function glowDot(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, alpha: number, hot: boolean) {
  ctx.globalAlpha = alpha * 0.35
  ctx.fillStyle = '#ff7a1f'
  ctx.beginPath(); ctx.arc(x, y, size * 3, 0, Math.PI * 2); ctx.fill()
  ctx.globalAlpha = alpha
  ctx.fillStyle = hot ? '#fff0c8' : '#ffb04a'
  ctx.beginPath(); ctx.arc(x, y, size, 0, Math.PI * 2); ctx.fill()
}

export interface RevealOptions {
  title:    string
  subtitle: string
  footer:   string
  /** Capas separadas para el parallax; sin ellas se usa la imagen plana */
  layers?:  RevealLayers
}

/** Prepara un dibujante de cuadros (t en segundos) sobre el canvas dado. */
async function makeRenderer(canvas: HTMLCanvasElement, avatarDataUrl: string, opts: RevealOptions) {
  canvas.width = REVEAL_W
  canvas.height = REVEAL_H
  const ctx = canvas.getContext('2d')!
  await Promise.all([
    document.fonts.load('700 34px Cinzel'),
    document.fonts.load('500 16px Prompt'),
  ]).catch(() => {})
  const avatar = await loadImage(avatarDataUrl)

  // Brasas persistentes del fondo
  const embers = Array.from({ length: 70 }, () => ({
    x: Math.random() * REVEAL_W, y: Math.random() * REVEAL_H,
    v: 40 + Math.random() * 110, s: 1 + Math.random() * 2.6,
    ph: Math.random() * 10, sw: 10 + Math.random() * 30, hot: Math.random() > 0.65,
  }))
  let burst: Spark[] = []
  let burstDone = false
  const clock0 = performance.now()
  let last = 0

  const cx = REVEAL_W / 2, cy = REVEAL_H * 0.45

  function background(t: number) {
    const bg = ctx.createRadialGradient(cx, cy, 60, cx, cy, REVEAL_H * 0.75)
    bg.addColorStop(0, '#4a1414')
    bg.addColorStop(0.5, '#220a0c')
    bg.addColorStop(1, '#0c0405')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, REVEAL_W, REVEAL_H)

    // Haces de luz desde abajo, moviéndose despacio
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 4; i++) {
      const base = REVEAL_W * (0.15 + i * 0.23)
      const ang = Math.sin(t * 0.6 + i * 1.7) * 0.35 + (i - 1.5) * 0.12
      ctx.save()
      ctx.translate(base, REVEAL_H + 20)
      ctx.rotate(ang)
      const g = ctx.createLinearGradient(0, 0, 0, -REVEAL_H * 1.1)
      g.addColorStop(0, 'rgba(255,170,60,0.22)')
      g.addColorStop(1, 'rgba(255,120,40,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.lineTo(70, -REVEAL_H * 1.1); ctx.lineTo(-70, -REVEAL_H * 1.1)
      ctx.closePath(); ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }

  function updateEmbers(dt: number, t: number) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const e of embers) {
      e.y -= e.v * dt
      if (e.y < -10) { e.y = REVEAL_H + 10; e.x = Math.random() * REVEAL_W }
      const x = e.x + Math.sin(t * 1.3 + e.ph) * e.sw
      const flick = 0.55 + 0.45 * Math.sin(t * 14 + e.ph * 3)
      glowDot(ctx, x, e.y, e.s, flick * clamp(e.y / REVEAL_H + 0.2), e.hot)
    }
    ctx.restore()
  }

  function spawnBurst() {
    for (let i = 0; i < 120; i++) {
      const a = Math.random() * Math.PI * 2
      const sp = 220 + Math.random() * 620
      burst.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, life: 0, max: 0.9 + Math.random() * 0.9, size: 1.5 + Math.random() * 3 })
    }
  }

  function updateBurst(dt: number) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    burst = burst.filter(p => (p.life += dt) < p.max)
    for (const p of burst) {
      p.vx *= 0.94; p.vy = p.vy * 0.94 - 30 * dt * 10
      p.x += p.vx * dt; p.y += p.vy * dt
      glowDot(ctx, p.x, p.y, p.size, 1 - p.life / p.max, p.life < 0.25)
    }
    ctx.restore()
  }

  // Brillo holográfico: una franja diagonal que cruza la carta completa.
  // El recorrido se calcula proyectando las esquinas de la carta sobre la
  // dirección del barrido, así la franja entra y sale del todo (sin cortes),
  // y su intensidad sube y baja con una curva suave.
  const SHEEN_ANGLE = (62 * Math.PI) / 180
  const SHEEN_HALF = 150
  function sheen(t: number, a: number, b: number) {
    const raw = seg(t, a, b)
    if (raw <= 0 || raw >= 1) return
    sheenAt(easeInOutCubic(raw), Math.pow(Math.sin(Math.PI * raw), 0.6))   // aparece y se desvanece suave
  }
  // k = posición de la franja (0 entra, 1 sale), alpha = intensidad
  function sheenAt(k: number, alpha: number) {
    const dx = Math.cos(SHEEN_ANGLE), dy = Math.sin(SHEEN_ANGLE)
    const proj = [[-CW / 2, -CH / 2], [CW / 2, -CH / 2], [-CW / 2, CH / 2], [CW / 2, CH / 2]].map(([x, y]) => x * dx + y * dy)
    const from = Math.min(...proj) - SHEEN_HALF, to = Math.max(...proj) + SHEEN_HALF
    const pos = from + (to - from) * k
    const g = ctx.createLinearGradient(dx * (pos - SHEEN_HALF), dy * (pos - SHEEN_HALF), dx * (pos + SHEEN_HALF), dy * (pos + SHEEN_HALF))
    g.addColorStop(0, 'rgba(255,255,255,0)')
    g.addColorStop(0.3, 'rgba(255,226,160,0.22)')
    g.addColorStop(0.5, 'rgba(255,255,255,0.42)')
    g.addColorStop(0.65, 'rgba(232,120,154,0.22)')
    g.addColorStop(0.8, 'rgba(120,220,200,0.14)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.save()
    rr(ctx, -CW / 2, -CH / 2, CW, CH, 28); ctx.clip()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = alpha
    ctx.fillStyle = g
    ctx.fillRect(-CW / 2, -CH / 2, CW, CH)
    ctx.restore()
  }

  // Sombra SOLO en el contorno de la carta. Si quedara activa para el resto
  // del dibujo, Safari (iPhone) la proyecta desplazada bajo cada texto y se
  // ve como letras duplicadas.
  function frameShell() {
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 25
    ctx.fillStyle = goldGradient(ctx, -CW / 2, -CH / 2, CW / 2, CH / 2)
    rr(ctx, -CW / 2, -CH / 2, CW, CH, 28); ctx.fill()
    ctx.restore()
  }

  function drawBack(t: number) {
    frameShell()
    const ix = -CW / 2 + 12, iy = -CH / 2 + 12, iw = CW - 24, ih = CH - 24
    const g = ctx.createRadialGradient(0, -20, 20, 0, 0, CH * 0.6)
    g.addColorStop(0, '#8a2020'); g.addColorStop(0.6, '#4a1012'); g.addColorStop(1, '#22080a')
    ctx.fillStyle = g
    rr(ctx, ix, iy, iw, ih, 20); ctx.fill()

    // patrón de rombos
    ctx.save()
    rr(ctx, ix, iy, iw, ih, 20); ctx.clip()
    ctx.strokeStyle = 'rgba(245,194,90,0.12)'; ctx.lineWidth = 1
    for (let y = -CH; y < CH; y += 40) for (let x = -CW; x < CW; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, y - 20); ctx.lineTo(x + 20, y); ctx.lineTo(x, y + 20); ctx.lineTo(x - 20, y); ctx.closePath(); ctx.stroke()
    }
    ctx.restore()

    ctx.strokeStyle = 'rgba(245,194,90,0.8)'; ctx.lineWidth = 2
    rr(ctx, ix + 10, iy + 10, iw - 20, ih - 20, 14); ctx.stroke()

    // loto central que respira
    ctx.save()
    ctx.translate(0, 0)
    ctx.shadowColor = 'rgba(255,150,50,0.9)'
    ctx.shadowBlur = 18 + 10 * Math.sin(t * 4)
    ctx.strokeStyle = '#f5c25a'; ctx.lineWidth = 3
    drawLotus(ctx, 1.65); ctx.stroke()
    ctx.restore()

    ctx.textAlign = 'center'
    ctx.fillStyle = goldGradient(ctx, -120, -250, 120, -220)
    ctx.font = '700 40px Cinzel, Georgia, serif'
    ctx.fillText('CASTELLS', 0, -CH / 2 + 92)
    ctx.fillStyle = 'rgba(253,230,170,0.75)'
    ctx.font = '500 15px Prompt, sans-serif'
    ctx.fillText('P U R S U I T   O F   C O N S C I E N C I A', 0, CH / 2 - 62)
    // Reloj continuo (no se reinicia al tocar): el brillo del reverso sigue su
    // ciclo sin saltos entre la espera y el volteo
    const w = (performance.now() - clock0) / 1000
    sheen(0.4 + (w % 4.4), 0.4, 2.6)   // ~2.2 s de pasada cada 4.4 s
  }

  // Parallax como en el builder: el escenario va al fondo, el personaje flota
  // al frente y los overlays aún más adelante. Con el teléfono inclinado cada
  // plano se desplaza distinto; las capas se dibujan algo más grandes que la
  // ventana para que al moverse nunca se vea un borde vacío.
  function drawParallax(L: RevealLayers, ax: number, ay: number, as: number, t: number, show: boolean) {
    const px = show && tilt.active ? tilt.x : 0
    const py = show && tilt.active ? tilt.y : 0
    const float = Math.sin((t * Math.PI * 2) / 5) * as * 0.013      // misma flotación que fx-float

    const bs = as * 1.08
    ctx.drawImage(L.bg, ax - (bs - as) / 2 - px * 14, ay - (bs - as) / 2 - py * 10, bs, bs)

    const cs = as * 1.05   // anclado abajo: el torso sobresale del borde inferior
    ctx.drawImage(L.char, ax - (cs - as) / 2 + px * 10, ay - (cs - as) * 0.3 + py * 6 - float, cs, cs)

    const fs = as * 1.08
    for (const f of L.fx) {
      ctx.save()
      ctx.globalCompositeOperation = f.blend
      ctx.globalAlpha = f.opacity
      ctx.drawImage(f.canvas, ax - (fs - as) / 2 + px * 18, ay - (fs - as) / 2 + py * 12, fs, fs)
      ctx.restore()
    }
  }

  function drawFront(t: number, show = false) {
    frameShell()
    const ix = -CW / 2 + 12, iy = -CH / 2 + 12, iw = CW - 24, ih = CH - 24
    ctx.fillStyle = '#1f0b0d'
    rr(ctx, ix, iy, iw, ih, 20); ctx.fill()

    const as = CW - 64, ax = -as / 2, ay = -CH / 2 + 32
    ctx.save()
    rr(ctx, ax, ay, as, as, 16); ctx.clip()
    if (opts.layers) drawParallax(opts.layers, ax, ay, as, t, show)
    else ctx.drawImage(avatar, ax, ay, as, as)
    ctx.restore()
    ctx.strokeStyle = goldGradient(ctx, ax, ay, ax + as, ay + as); ctx.lineWidth = 4
    rr(ctx, ax, ay, as, as, 16); ctx.stroke()

    const by = ay + as
    ctx.textAlign = 'center'
    ctx.fillStyle = goldGradient(ctx, -150, by + 20, 150, by + 60)
    let size = 40
    ctx.font = `700 ${size}px Cinzel, Georgia, serif`
    while (ctx.measureText(opts.title).width > iw - 40 && size > 18) { size -= 2; ctx.font = `700 ${size}px Cinzel, Georgia, serif` }
    ctx.fillText(opts.title, 0, by + 62)
    ctx.fillStyle = 'rgba(253,230,170,0.75)'
    ctx.font = '500 18px Prompt, sans-serif'
    ctx.fillText(opts.subtitle, 0, by + 96)
    ctx.fillStyle = '#e8892b'
    ctx.font = '500 14px Prompt, sans-serif'
    ctx.fillText('◆   ◆   ◆', 0, by + 132)

    if (show) {
      // vitrina: el destello sigue la inclinación del teléfono, como una carta holográfica
      sheenAt(Math.max(0.08, Math.min(0.92, 0.5 + tilt.x * 0.55 + tilt.y * 0.35)), 0.9)
    } else {
      sheen(t, 3.2, 6.0)   // una pasada lenta (~2.8 s) para que se aprecie
    }
  }

  // hold = esperando el toque: la carta flota boca abajo, sin voltear
  // show = vitrina tras el reveal: la carta de frente reacciona a la inclinación
  function draw(t: number, mode: 'hold' | 'play' | 'show' = 'play') {
    const hold = mode === 'hold', show = mode === 'show'
    const dt = Math.min(0.05, Math.max(0, t - last)); last = t
    background(t)
    updateEmbers(dt, t)

    // glow tras la carta — crece hacia el giro y estalla al revelar
    const pulse = hold ? 0.6 : show ? 0.75 + 0.1 * Math.sin(t * 2) : t < FLIP_START ? seg(t, 0.3, FLIP_START) * 0.6 : t < FLIP_END ? 1 : 0.7 + 0.15 * Math.sin(t * 3)
    const glow = ctx.createRadialGradient(cx, cy, 40, cx, cy, 420)
    glow.addColorStop(0, `rgba(255,170,60,${0.55 * pulse})`)
    glow.addColorStop(0.5, `rgba(232,120,154,${0.18 * pulse})`)
    glow.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = glow; ctx.fillRect(0, 0, REVEAL_W, REVEAL_H); ctx.restore()

    // transformaciones de la carta
    const intro = easeOutBack(seg(t, 0, 0.8))
    const flipK = hold ? 0 : show ? 1 : easeInOutCubic(seg(t, FLIP_START, FLIP_END))
    const sway = tilt.active ? tilt.x * 0.45 : Math.sin(t * 2.2) * 0.18
    const angle = flipK * Math.PI + (hold || (!show && t < FLIP_START) ? sway : show ? (tilt.active ? tilt.x * 0.45 : 0) : 0)
    const pop = 1 + Math.sin(flipK * Math.PI) * 0.08
    const scale = (0.55 + 0.45 * intro) * pop
    const floatY = Math.sin(t * 1.8) * 10 + (tilt.active && (hold || show) ? tilt.y * 24 : 0)
    const squashY = tilt.active && (hold || show) ? 1 - Math.abs(tilt.y) * 0.1 : 1

    if (!hold && !burstDone && t >= (FLIP_START + FLIP_END) / 2) { spawnBurst(); burstDone = true }

    ctx.save()
    ctx.globalAlpha = clamp(t / 0.4)
    ctx.translate(cx, cy + floatY)
    ctx.transform(1, Math.sin(angle) * 0.12, 0, 1, 0, 0)          // leve perspectiva
    ctx.scale(Math.max(0.02, Math.abs(Math.cos(angle))) * scale, scale * squashY)
    if (Math.cos(angle) >= 0) drawBack(t)
    else drawFront(t, show)
    // sombreado del canto al girar
    const edge = 1 - Math.abs(Math.cos(angle))
    if (edge > 0.02) {
      ctx.fillStyle = `rgba(0,0,0,${edge * 0.55})`
      rr(ctx, -CW / 2, -CH / 2, CW, CH, 28); ctx.fill()
    }
    ctx.restore()

    updateBurst(dt)

    // pie con el sitio
    ctx.globalAlpha = hold ? 0 : show ? 1 : clamp((t - 3.2) / 0.6)
    ctx.textAlign = 'center'
    ctx.fillStyle = 'rgba(253,230,170,0.8)'
    ctx.font = '500 20px Prompt, sans-serif'
    ctx.fillText(opts.footer, cx, REVEAL_H - 90)
    ctx.globalAlpha = 1
  }

  return draw
}

export interface RevealPlayer {
  /** Reproduce el reveal en el canvas; si el navegador puede, lo graba a la vez */
  play: (onProgress?: (p: number) => void) => Promise<{ blob: Blob; ext: string; mime: string } | null>
  /** Tras el reveal: la carta queda en vivo y reacciona a la inclinación */
  showcase: () => void
  /** Detiene cualquier animación (al cerrar el modal o re-preparar) */
  dispose: () => void
}

/**
 * Arranca la espera en el canvas del modal: la carta entra y flota boca
 * abajo en bucle. Al llamar play() se voltea en vivo y, si hay
 * MediaRecorder, se graba (el video empieza con la carta ya flotando).
 */
export async function createReveal(
  canvas: HTMLCanvasElement,
  avatarDataUrl: string,
  opts: RevealOptions,
): Promise<RevealPlayer> {
  const draw = await makeRenderer(canvas, avatarDataUrl, opts)
  let idle = true
  let showing = false
  const idleStart = performance.now()
  const idleTick = (now: number) => {
    if (!idle) return
    draw((now - idleStart) / 1000, 'hold')
    requestAnimationFrame(idleTick)
  }
  requestAnimationFrame(idleTick)

  return {
    dispose() { idle = false; showing = false },
    showcase() {
      showing = true
      const start = performance.now()
      const tick = (now: number) => {
        if (!showing) return
        draw(REVEAL_SECONDS + (now - start) / 1000, 'show')
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    },
    async play(onProgress) {
      idle = false
      const format = pickVideoMime()
      let rec: MediaRecorder | null = null
      let stream: MediaStream | null = null
      const chunks: Blob[] = []
      let stopped: Promise<void> = Promise.resolve()
      if (format) {
        stream = canvas.captureStream(30)
        rec = new MediaRecorder(stream, { mimeType: format.mime, videoBitsPerSecond: 5_000_000 })
        rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
        stopped = new Promise<void>(res => { rec!.onstop = () => res() })
        rec.start(250)
      }

      const span = REVEAL_SECONDS - PLAY_FROM
      await new Promise<void>(resolve => {
        const start = performance.now()
        const tick = (now: number) => {
          const e = (now - start) / 1000
          draw(PLAY_FROM + Math.min(e, span))
          onProgress?.(Math.min(1, e / span))
          if (e < span) requestAnimationFrame(tick)
          else resolve()
        }
        requestAnimationFrame(tick)
      })

      if (!rec || !format) return null
      rec.stop()
      stream?.getTracks().forEach(tr => tr.stop())
      await stopped
      const type = format.mime.split(';')[0]
      return { blob: new Blob(chunks, { type }), ext: format.ext, mime: type }
    },
  }
}
