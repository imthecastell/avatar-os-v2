'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import Image from 'next/image'
import type { AvatarState, Layer, Asset, AssetTransform, LayerException, LayerDefault, Collection, SiteSettings, ColorUnlock, ColorPalette } from '@/types'
import { pickThumb } from '@/lib/thumb'
import { makeT } from '@/lib/i18n/dict'
import ExportModal from '@/components/builder/ExportModal'
import ConfettiBurst from '@/components/builder/ConfettiBurst'
import DustBurst from '@/components/builder/DustBurst'
import LotusBurst, { LOTUS_MS } from '@/components/builder/LotusBurst'
import AvatarStage, { type AvatarStageHandle, type RevealLayers } from '@/components/builder/AvatarStage'
import WelcomeScreen from '@/components/builder/WelcomeScreen'
import LocaleSwitcher from '@/components/builder/LocaleSwitcher'
import ColorSwatchPicker, { type Swatch } from '@/components/builder/ColorSwatchPicker'
import Credits from '@/components/builder/Credits'
import TechBackdrop from '@/components/ui/TechBackdrop'
import { LayerIcon, IconSparkles, IconDice, IconReset, IconMusic, IconMute, IconArrowLeft, IconArrowRight, IconKey, IconUnlock, IconCheck, IconClose, IconNone } from '@/components/ui/Icons'
import Link from 'next/link'

// Elige el idioma más cercano dentro de un registro { es, en, nl, fr, ...resto }
type LocalizedLabel = { es: string; en: string; nl: string; fr: string }
function pickLang(obj: LocalizedLabel, locale: string): string {
  return obj[locale as keyof LocalizedLabel] ?? obj.en
}

// ── Share URL helpers ─────────────────────────────────────
// assetTransform viaja aparte de AvatarState (es un override de sesión, no
// un campo del estado "oficial") pero se incluye igual en el link para que
// un ajuste manual de posición sobreviva a compartir/recargar vía ?s=.
function encodeState(state: AvatarState, assetTransform: Record<string, AssetTransform>): string {
  const compact = {
    c: state.collectionId,
    t: state.tokens,
    s: state.selectedAssets,
    k: state.unlockedKeywords,
    x: state.extraColor,
    a: assetTransform,
  }
  return btoa(JSON.stringify(compact))
}

function decodeState(encoded: string): (Partial<AvatarState> & { assetTransform?: Record<string, AssetTransform> }) | null {
  try {
    const d = JSON.parse(atob(encoded))
    return {
      collectionId:     d.c,
      tokens:           d.t,
      selectedAssets:   d.s,
      unlockedKeywords: d.k ?? [],
      extraColor:       d.x ?? false,
      assetTransform:   d.a ?? {},
    }
  } catch {
    return null
  }
}

// ── Código de avatar (Community of Tomorrow) ─────────────
// Guarda la combinación + una imagen reducida y devuelve el código; null si
// la tabla aún no existe, no hay red o tarda demasiado.
async function saveAvatarCode(state: string, collectionId: string, pngDataUrl: string): Promise<string | null> {
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new window.Image(); i.onload = () => res(i); i.onerror = rej; i.src = pngDataUrl
    })
    const size = 640
    const c = document.createElement('canvas')
    c.width = c.height = size
    c.getContext('2d')!.drawImage(img, 0, 0, size, size)
    const req = fetch('/api/community', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state, collectionId, image: c.toDataURL('image/png') }),
    }).then(r => r.ok ? r.json() : null).then(d => (d?.code as string) ?? null)
    return await Promise.race([req, new Promise<null>(r => setTimeout(() => r(null), 8000))])
  } catch {
    return null
  }
}

// ── Constants ─────────────────────────────────────────────

// Capas ocultas en builder — ahora se leen de layer.visibleInBuilder (gestionado en admin)
// Mantenemos este set solo para la capa hair-front que se gestiona dentro del tab de cabello
const ALWAYS_HIDDEN = new Set(['hair-front'])

// Emojis y labels por capa
const LAYER_META: Record<string, { emoji: string; es: string; en: string; nl: string; fr: string }> = {
  'background':   { emoji: '🌅', es: 'Fondo',      en: 'Background', nl: 'Achtergrond', fr: 'Fond' },
  'emotion':      { emoji: '😄', es: 'Expresión',  en: 'Expression', nl: 'Uitdrukking', fr: 'Expression' },
  'hair-back':    { emoji: '💇', es: 'Cabello',    en: 'Hair',       nl: 'Haar',        fr: 'Cheveux' },
  'head':         { emoji: '🧑', es: 'Cabeza',     en: 'Head',       nl: 'Hoofd',       fr: 'Tête' },
  'body':         { emoji: '🫁', es: 'Cuerpo',     en: 'Body',       nl: 'Lichaam',     fr: 'Corps' },
  'shirt':        { emoji: '👕', es: 'Ropa',       en: 'Outfit',     nl: 'Outfit',      fr: 'Tenue' },
  'clothes':      { emoji: '🧥', es: 'Prendas',    en: 'Clothes',    nl: 'Kleding',     fr: 'Vêtements' },
  'acc-front':    { emoji: '🎩', es: 'Accesorio',  en: 'Accessory',  nl: 'Accessoire',  fr: 'Accessoire' },
  'mask':         { emoji: '😷', es: 'Máscara',    en: 'Mask',       nl: 'Masker',      fr: 'Masque' },
  'effect-final': { emoji: '✨', es: 'Efecto',     en: 'Effect',     nl: 'Effect',      fr: 'Effet' },
  'frame':        { emoji: '🖼️', es: 'Marco',     en: 'Frame',      nl: 'Kader',       fr: 'Cadre' },
  'arch':         { emoji: '🏛️', es: 'Arco',      en: 'Arch',       nl: 'Boog',        fr: 'Arche' },
  'flower':       { emoji: '🌸', es: 'Flores',    en: 'Flowers',    nl: 'Bloemen',     fr: 'Fleurs' },
  'window':       { emoji: '🪟', es: 'Ventana',    en: 'Window',     nl: 'Venster',     fr: 'Fenêtre' },
  'mustache':     { emoji: '👨', es: 'Bigote',     en: 'Mustache',   nl: 'Snor',        fr: 'Moustache' },
  'hat':          { emoji: '🎩', es: 'Sombrero',   en: 'Hat',        nl: 'Hoed',        fr: 'Chapeau' },
}

// Tonos de piel fijos: siempre se ofrece el rango completo, de muy claro a
// muy oscuro, más tonos de fantasía. Si el admin configuró una paleta de piel,
// sus tonos extra se suman al final.
type NamedSwatch = { hex: string; fantasy: boolean; es: string; en: string }
const SKIN_TONES: NamedSwatch[] = [
  { hex: '#FDE7D6', fantasy: false, es: 'Porcelana', en: 'Porcelain' },
  { hex: '#F7D7C4', fantasy: false, es: 'Marfil',    en: 'Ivory' },
  { hex: '#F1C9A5', fantasy: false, es: 'Durazno',   en: 'Peach' },
  { hex: '#E0AC69', fantasy: false, es: 'Miel',      en: 'Honey' },
  { hex: '#C68642', fantasy: false, es: 'Canela',    en: 'Cinnamon' },
  { hex: '#A86B3C', fantasy: false, es: 'Caramelo',  en: 'Caramel' },
  { hex: '#8D5524', fantasy: false, es: 'Bronce',    en: 'Bronze' },
  { hex: '#6B3E26', fantasy: false, es: 'Cacao',     en: 'Cocoa' },
  { hex: '#4A2C1D', fantasy: false, es: 'Ébano',     en: 'Ebony' },
  { hex: '#2E1B12', fantasy: false, es: 'Obsidiana', en: 'Obsidian' },
  { hex: '#FFDC5D', fantasy: true,  es: 'Dorado',    en: 'Gold' },
  { hex: '#8B5CF6', fantasy: true,  es: 'Violeta',   en: 'Violet' },
  { hex: '#3B82F6', fantasy: true,  es: 'Azul',      en: 'Blue' },
  { hex: '#10B981', fantasy: true,  es: 'Esmeralda', en: 'Emerald' },
  { hex: '#F472B6', fantasy: true,  es: 'Rosa',      en: 'Pink' },
  { hex: '#9CA3AF', fantasy: true,  es: 'Piedra',    en: 'Stone' },
]

// Paleta básica de cabello si la colección no tiene una en Admin → Colores
const DEFAULT_HAIR_COLORS: NamedSwatch[] = [
  { hex: '#1A1A1A', fantasy: false, es: 'Negro',          en: 'Black' },
  { hex: '#3B2314', fantasy: false, es: 'Castaño oscuro', en: 'Dark brown' },
  { hex: '#6B3A2A', fantasy: false, es: 'Castaño',        en: 'Brown' },
  { hex: '#A0522D', fantasy: false, es: 'Caoba',          en: 'Auburn' },
  { hex: '#C9A96E', fantasy: false, es: 'Rubio oscuro',   en: 'Dark blond' },
  { hex: '#E8D5A3', fantasy: false, es: 'Rubio',          en: 'Blond' },
  { hex: '#B22222', fantasy: false, es: 'Pelirrojo',      en: 'Red' },
  { hex: '#BFC5CC', fantasy: false, es: 'Canoso',         en: 'Silver' },
  { hex: '#E91E8C', fantasy: true,  es: 'Rosa',           en: 'Pink' },
  { hex: '#7C3AED', fantasy: true,  es: 'Violeta',        en: 'Violet' },
  { hex: '#0EA5E9', fantasy: true,  es: 'Azul',           en: 'Blue' },
  { hex: '#00B181', fantasy: true,  es: 'Verde',          en: 'Green' },
]

// Paleta básica para cualquier asset con color editable sin muestras propias
const BASIC_PALETTE = ['#FFFFFF', '#1A1A1A', '#9CA3AF', '#DC2626', '#F97316', '#FACC15', '#16A34A', '#0EA5E9', '#2563EB', '#7C3AED', '#EC4899', '#8B5E3C']

function nameSwatches(list: NamedSwatch[], locale: string) {
  return list.map(s => ({ hex: s.hex, fantasy: s.fantasy, name: locale === 'es' ? s.es : s.en }))
}

// ── Ruta guiada (solo la primera visita) ──────────────────
// Cada paso muestra el panel de una o más capas; los pasos cuyas capas
// no existen o no tienen assets en la colección se omiten solos.
const WIZARD_FLOW: { keys: string[]; emoji: string; es: string; en: string; nl: string; fr: string }[] = [
  { keys: ['background'],   emoji: '🌅', es: 'Elige tu fondo',              en: 'Pick your background',    nl: 'Kies je achtergrond',        fr: 'Choisis ton fond' },
  { keys: ['frame'],        emoji: '🖼️', es: 'Elige el marco',              en: 'Pick the frame',          nl: 'Kies het kader',             fr: 'Choisis le cadre' },
  { keys: ['arch'],         emoji: '🏛️', es: 'Elige el arco',               en: 'Pick the arch',           nl: 'Kies de boog',               fr: "Choisis l'arche" },
  { keys: ['head', 'body'], emoji: '🧑', es: 'Forma del rostro y cuerpo',   en: 'Face shape & body',       nl: 'Gezichtsvorm & lichaam',     fr: 'Forme du visage et corps' },
  { keys: ['shirt'],        emoji: '👕', es: 'Elige la camiseta',           en: 'Pick the shirt',          nl: 'Kies het shirt',             fr: 'Choisis le t-shirt' },
  { keys: ['hair-back'],    emoji: '💇', es: 'Corte y color de cabello',    en: 'Hair style & color',      nl: 'Kapsel & haarkleur',         fr: 'Coupe et couleur de cheveux' },
  { keys: ['mask'],         emoji: '😷', es: 'Máscara (opcional)',          en: 'Mask (optional)',         nl: 'Masker (optioneel)',         fr: 'Masque (facultatif)' },
]

const WIZARD_DONE_KEY = 'avatarOS.wizardDone'
const MUSIC_OFF_KEY   = 'avatarOS.musicOff'
const MUSIC_SRC       = '/audio/la-noche-sonrie.mp3'

// ── Helpers ───────────────────────────────────────────────
function buildInitialState(collection: Collection | null, layers: Layer[], assets: Asset[], defaults: LayerDefault[]): AvatarState {
  const skinHex = defaults.find(d => d.tokenId === 'skin-color')?.defaultHex ?? '#C68642'
  const hairHex = defaults.find(d => d.tokenId === 'hair-color')?.defaultHex ?? '#3B2314'

  const selectedAssets: Record<string, string | null> = {}
  for (const layer of layers) {
    const def   = assets.find(a => a.layerKey === layer.layerKey && a.isDefault)
    const first = assets.find(a => a.layerKey === layer.layerKey && !a.keywordId)
    // Un default marcado en el admin se respeta aunque la capa sea opcional
    // (ej. body: opcional pero el avatar sin cuello/brazos se ve roto)
    selectedAssets[layer.layerKey] = def?.id ?? (layer.optional ? null : (first?.id ?? null))
  }

  return {
    collectionId:     collection?.id ?? '',
    tokens:           { 'skin-color': skinHex, 'hair-color': hairHex },
    selectedAssets,
    unlockedKeywords: [],
    extraColor:       false,
  }
}

function getHiddenLayers(state: AvatarState, exceptions: LayerException[]): Set<string> {
  const hidden = new Set<string>()
  for (const ex of exceptions) {
    const aid = state.selectedAssets[ex.triggerLayer]
    if (!aid) continue
    const matches = ex.triggerAssetPattern.endsWith('*')
      ? aid.startsWith(ex.triggerAssetPattern.slice(0, -1))
      : aid === ex.triggerAssetPattern
    if (matches && ex.action === 'hide') hidden.add(ex.affectedLayer)
  }
  return hidden
}

// Un asset con keywordId requiere esa keyword desbloqueada, o cualquier
// keyword master (la palabra clave universal que libera todo).
function isAssetUnlocked(asset: Asset, state: AvatarState, masterKeywordIds: string[]): boolean {
  if (!asset.keywordId) return true
  if (state.unlockedKeywords.includes(asset.keywordId)) return true
  return state.unlockedKeywords.some(id => masterKeywordIds.includes(id))
}

// Empareja un asset de hair-back con su hair-front correspondiente por el
// sufijo del nombre (ej. "Hair Back_3" ↔ "Hair Front_3") — los nombres llevan
// prefijos distintos ("Hair Back" / "Hair Front") así que comparar por
// igualdad exacta nunca coincide, dejando el peinado siempre calvo.
function matchingHairFront(back: Asset, assets: Asset[]): Asset | undefined {
  const key = back.name.replace(/hair\s*back\s*/i, '').trim().toLowerCase()
  return assets.find(a => a.layerKey === 'hair-front' && a.name.replace(/hair\s*front\s*/i, '').trim().toLowerCase() === key)
}

// Reglas de color_unlocks activas para una capa: la keyword requerida está
// desbloqueada (o el usuario tiene alguna keyword master) Y, si la regla
// exige un asset específico seleccionado (ej. una chaqueta abierta),
// ese asset es el que está activo en su propia capa.
function dedupUnlocks(matches: ColorUnlock[]): ColorUnlock[] {
  // Varias palabras clave pueden desbloquear la MISMA función de color (ej.
  // "Lentes" con 3-4 palabras válidas) — cada una crea su propia fila, pero
  // si más de una está activa a la vez deben mostrarse como un solo control,
  // no repetido.
  const seen = new Set<string>()
  return matches.filter(u => {
    const sig = `${u.targetAssetId ?? ''}|${u.targetRole}|${u.mode}|${(u.swatches ?? []).join(',')}`
    if (seen.has(sig)) return false
    seen.add(sig)
    return true
  })
}

function getActiveColorUnlocks(
  colorUnlocks: ColorUnlock[], state: AvatarState, masterKeywordIds: string[], assets: Asset[], layers: Layer[], layerKey: string
): ColorUnlock[] {
  const hasMaster = state.unlockedKeywords.some(id => masterKeywordIds.includes(id))
  const relevant = colorUnlocks.filter(u => u.targetLayerKey === layerKey)
  const selectedId = state.selectedAssets[layerKey] ?? null
  const selectedAsset = selectedId ? assets.find(a => a.id === selectedId) ?? null : null

  // Reglas propias del asset seleccionado (target_asset_id) — si existen,
  // mandan por completo sobre el default de la capa, estén o no
  // actualmente desbloqueadas por palabra clave (si el admin las configuró
  // con keyword, es porque NO quiere que el default libre las reemplace).
  const ownRules = selectedAsset ? relevant.filter(u => u.targetAssetId === selectedAsset.id) : []
  if (ownRules.length > 0) {
    const matches = ownRules.filter(u => !u.keywordId || hasMaster || state.unlockedKeywords.includes(u.keywordId))
    return dedupUnlocks(matches)
  }

  // Reglas cruzadas entre capas (scopeAssetId, sin targetAssetId) — igual que antes.
  const scopeRules = relevant.filter(u => !u.targetAssetId).filter(u => {
    if (u.keywordId && !hasMaster && !state.unlockedKeywords.includes(u.keywordId)) return false
    if (u.scopeAssetId) {
      const scopeAsset = assets.find(a => a.id === u.scopeAssetId)
      if (!scopeAsset || state.selectedAssets[scopeAsset.layerKey] !== u.scopeAssetId) return false
    }
    return true
  })
  if (scopeRules.length > 0) return dedupUnlocks(scopeRules)

  // Sin overrides — se hereda el default de la capa, salvo que el asset lo
  // haya desactivado puntualmente (colorDisabled).
  const layer = layers.find(l => l.layerKey === layerKey)
  if (layer?.colorEditable && selectedAsset && !selectedAsset.colorDisabled && layer.colorTargetRole) {
    const hasRole = selectedAsset.colorMap.some(c => c.role === layer.colorTargetRole)
    if (hasRole) {
      const base = {
        collectionId: layer.collectionId, keywordId: null, scopeAssetId: null,
        targetLayerKey: layerKey, targetAssetId: null, targetRole: layer.colorTargetRole,
        swatches: layer.colorSwatches,
      }
      if (layer.colorMode === 'both') {
        return [
          { ...base, id: `layer-default:${layer.id}:swatches`, mode: 'swatches' as const },
          { ...base, id: `layer-default:${layer.id}:wheel`,    mode: 'wheel'    as const },
        ]
      }
      return [{ ...base, id: `layer-default:${layer.id}`, mode: layer.colorMode === 'wheel' ? 'wheel' as const : 'swatches' as const }]
    }
  }
  return []
}

// ── Component ─────────────────────────────────────────────
interface Props {
  locale: string
  collection: Collection | null
  layers: Layer[]
  assets: Asset[]
  exceptions: LayerException[]
  defaults: LayerDefault[]
  settings?: SiteSettings | null
  colorUnlocks?: ColorUnlock[]
  masterKeywordIds?: string[]
  colorPalettes?: ColorPalette[]
}

export default function BuilderClient({ locale: initialLocale, collection, layers, assets, exceptions, defaults, settings, colorUnlocks = [], masterKeywordIds = [], colorPalettes = [] }: Props) {
  const [locale, setLocale]       = useState(initialLocale)
  const router   = useRouter()
  const pathname = usePathname()

  // Cambiar de idioma navega de verdad (no solo actualiza el estado local) —
  // así la cookie NEXT_LOCALE y la URL quedan en el mismo idioma que se ve en
  // pantalla, y no "regresan" al recargar o compartir el link.
  function changeLocale(next: string) {
    setLocale(next)
    const rest = pathname.replace(/^\/(es|en|nl|fr)/, '')
    const query = typeof window !== 'undefined' ? window.location.search : ''
    router.push(`/${next}${rest}${query}`)
  }

  const [state, setState]         = useState<AvatarState>(() => buildInitialState(collection, layers, assets, defaults))

  // Paletas configurables en Admin → Colores; si la colección todavía no
  // tiene una guardada, se usa la interna por defecto.
  const adminSkin  = colorPalettes.find(p => p.paletteKey === 'skin')?.swatches ?? []
  const skinTones  = [
    ...nameSwatches(SKIN_TONES, locale),
    ...adminSkin.filter(a => !SKIN_TONES.some(s => s.hex.toLowerCase() === a.hex.toLowerCase())),
  ]
  const adminHair  = colorPalettes.find(p => p.paletteKey === 'hair')?.swatches
  const hairColors = adminHair?.length ? adminHair : nameSwatches(DEFAULT_HAIR_COLORS, locale)
  const basicPalette = colorPalettes.find(p => p.paletteKey === 'clothing')?.swatches.map(s => s.hex) ?? BASIC_PALETTE
  const [exportUrl, setExportUrl] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const [revealLayers, setRevealLayers] = useState<RevealLayers | null>(null)
  const [avatarCode, setAvatarCode] = useState<string | null>(null)
  const [shareUrl, setShareUrl]   = useState<string | null>(null)
  const [showWelcome, setShowWelcome] = useState(true)
  const stageRef                  = useRef<AvatarStageHandle | null>(null)

  // Música de fondo — los navegadores solo permiten sonido tras un toque del
  // usuario, así que arranca al entrar desde la bienvenida. La preferencia
  // de silencio se recuerda entre visitas.
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [musicOn, setMusicOn] = useState(true)
  useEffect(() => { setMusicOn(localStorage.getItem(MUSIC_OFF_KEY) !== '1') }, [])

  function startMusic() {
    if (!audioRef.current) {
      const a = new Audio(MUSIC_SRC)
      a.loop = true
      a.volume = 0.35
      audioRef.current = a
    }
    audioRef.current.play().catch(() => { /* bloqueado por el navegador — el botón permite reintentar */ })
  }

  function toggleMusic() {
    const next = !musicOn
    setMusicOn(next)
    localStorage.setItem(MUSIC_OFF_KEY, next ? '0' : '1')
    if (next) startMusic()
    else audioRef.current?.pause()
  }

  // Pausar al salir de la pestaña / bloquear el teléfono y reanudar al volver
  useEffect(() => {
    const onVis = () => {
      const a = audioRef.current
      if (!a) return
      if (document.hidden) a.pause()
      else if (musicOn) a.play().catch(() => {})
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [musicOn])

  useEffect(() => () => { audioRef.current?.pause() }, [])

  // Respaldo: si el navegador bloqueó el arranque (ej. Safari tras validar la
  // palabra clave en red), la música empieza con el primer toque en el builder
  useEffect(() => {
    if (showWelcome || !musicOn) return
    const onTap = () => { if (!audioRef.current || audioRef.current.paused) startMusic() }
    document.addEventListener('pointerdown', onTap, { once: true })
    return () => document.removeEventListener('pointerdown', onTap)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showWelcome, musicOn])

  // FX — solo afectan la UI mientras se arma el avatar; el PNG exportado es estático
  const [popTick,  setPopTick]  = useState(0)   // pop del canvas al elegir pieza/color
  const [diceTick, setDiceTick] = useState(0)   // giro del dado al randomizar
  const [burstId,  setBurstId]  = useState(0)   // confetti al desbloquear keyword
  const [lotusTick, setLotusTick] = useState(0) // loto de chispas al crear el PFP

  // Ruta guiada — null = modo libre; se activa solo si nunca se completó
  const [wizardStep, setWizardStep] = useState<number | null>(null)

  // Ajuste de escala/posición por usuario — para cualquier asset con
  // allowTransform=true (algunas piezas necesitan un pequeño ajuste manual
  // para calzar con el resto). Vive en sesión y se restaura desde
  // sessionStorage (recargar la pestaña) o desde ?s= (link compartido);
  // no se guarda como default del asset en el servidor — eso lo maneja el
  // admin por separado en Studio.
  const ASSET_TRANSFORM_KEY = 'avatar-os:asset-transform'
  const [assetTransform, setAssetTransform] = useState<Record<string, AssetTransform>>({})

  const canvasAssets = useMemo(
    () => assets.map(a => assetTransform[a.id] ? { ...a, transform: assetTransform[a.id] } : a),
    [assets, assetTransform]
  )

  useEffect(() => {
    if (!localStorage.getItem(WIZARD_DONE_KEY)) setWizardStep(0)
  }, [])

  // Restaura el ajuste manual de posición guardado en esta pestaña (si el
  // link trae ?s= con su propio ajuste, ese tiene prioridad — ver abajo)
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(ASSET_TRANSFORM_KEY)
      if (saved) setAssetTransform(JSON.parse(saved))
    } catch { /* sessionStorage no disponible o dato corrupto — ignorar */ }
  }, [])

  useEffect(() => {
    try {
      if (Object.keys(assetTransform).length > 0) {
        sessionStorage.setItem(ASSET_TRANSFORM_KEY, JSON.stringify(assetTransform))
      } else {
        sessionStorage.removeItem(ASSET_TRANSFORM_KEY)
      }
    } catch { /* sessionStorage no disponible (modo privado, cuota, etc.) */ }
  }, [assetTransform])

  // Load avatar state from URL ?s= param on first render
  useEffect(() => {
    const params  = new URLSearchParams(window.location.search)
    const encoded = params.get('s')
    if (!encoded) return
    const decoded = decodeState(encoded)
    if (!decoded) return
    setState(s => ({
      ...s,
      ...(decoded.tokens         ? { tokens:           decoded.tokens }         : {}),
      ...(decoded.selectedAssets ? { selectedAssets:   decoded.selectedAssets } : {}),
      ...(decoded.unlockedKeywords ? { unlockedKeywords: decoded.unlockedKeywords } : {}),
      extraColor: decoded.extraColor ?? false,
    }))
    if (decoded.assetTransform && Object.keys(decoded.assetTransform).length > 0) {
      setAssetTransform(decoded.assetTransform)
    }
  }, [])

  // Tab activo: capas visibles en admin, con al menos un asset (excluyendo hair-front)
  const visibleLayers = layers.filter(l =>
    l.visibleInBuilder &&
    !ALWAYS_HIDDEN.has(l.layerKey) &&
    assets.some(a => a.layerKey === l.layerKey)
  )
  const [activeCat, setActiveCat] = useState<string>(visibleLayers[0]?.layerKey ?? '')

  // Pasos del wizard aplicables a esta colección (capa visible + con assets)
  const wizardSteps = WIZARD_FLOW.filter(step =>
    step.keys.some(k =>
      visibleLayers.some(l => l.layerKey === k) &&
      assets.some(a => a.layerKey === k)
    )
  )

  // Capas obligatorias (optional=false) que aún no tienen asset elegido —
  // mientras existan, no se puede avanzar el wizard ni exportar el avatar.
  // hair-front no está en visibleLayers (vive dentro del tab "Cabello") pero
  // igual puede marcarse obligatoria, así que se incluye a mano.
  const requirableLayers = layers.filter(l =>
    !l.optional &&
    assets.some(a => a.layerKey === l.layerKey) &&
    (l.visibleInBuilder || l.layerKey === 'hair-front')
  )
  const missingRequiredKeys = requirableLayers.filter(l => !state.selectedAssets[l.layerKey]).map(l => l.layerKey)
  const currentStepMissing = wizardStep !== null && wizardSteps[wizardStep]
    ? wizardSteps[wizardStep].keys.filter(k => missingRequiredKeys.includes(k))
    : []

  function finishWizard() {
    localStorage.setItem(WIZARD_DONE_KEY, '1')
    setWizardStep(null)
  }

  function nextWizardStep() {
    if (wizardStep === null) return
    if (wizardStep >= wizardSteps.length - 1) { setBurstId(b => b + 1); finishWizard() }
    else setWizardStep(wizardStep + 1)
  }

  const hiddenLayers = getHiddenLayers(state, exceptions)

  const t = makeT(locale)

  // ── State mutations ───────────────────────────────────
  function setToken(key: string, hex: string) {
    setState(s => ({ ...s, tokens: { ...s.tokens, [key]: hex } }))
    setPopTick(t => t + 1)
  }

  function selectAsset(layerKey: string, assetId: string | null) {
    setState(s => ({ ...s, selectedAssets: { ...s.selectedAssets, [layerKey]: assetId } }))
    setPopTick(t => t + 1)
  }

  // Cabello: enlaza hair-back + hair-front por nombre, aplica suggestedColor si existe
  function selectHair(assetId: string | null) {
    setState(s => {
      const sel: Record<string, string | null> = { ...s.selectedAssets, 'hair-back': assetId }
      if (assetId) {
        const back  = assets.find(a => a.id === assetId)
        const front = back ? matchingHairFront(back, assets) : null
        sel['hair-front'] = front?.id ?? null
        if (back?.suggestedColor) {
          return { ...s, selectedAssets: sel, tokens: { ...s.tokens, 'hair-color': back.suggestedColor } }
        }
      } else {
        sel['hair-front'] = null
      }
      return { ...s, selectedAssets: sel }
    })
    setPopTick(t => t + 1)
  }

  function randomize() {
    setDiceTick(t => t + 1)
    setPopTick(t => t + 1)
    const sel: Record<string, string | null> = {}
    for (const layer of layers) {
      const opts = assets.filter(a => a.layerKey === layer.layerKey && isAssetUnlocked(a, state, masterKeywordIds))
      if (!opts.length) { sel[layer.layerKey] = null; continue }
      // body nunca se omite: sin él la cabeza queda flotando sin cuello ni brazos
      if (layer.optional && layer.layerKey !== 'body' && Math.random() < 0.4) { sel[layer.layerKey] = null; continue }
      sel[layer.layerKey] = opts[Math.floor(Math.random() * opts.length)].id
    }
    // Sombrero y accesorio comparten la cabeza (cuernos, coronas…): el aleatorio
    // deja solo uno para que no se encimen
    if (sel['hat'] && sel['acc-front']) {
      if (Math.random() < 0.5) sel['hat'] = null
      else sel['acc-front'] = null
    }
    // Sincronizar hair-front con hair-back
    if (sel['hair-back']) {
      const back  = assets.find(a => a.id === sel['hair-back'])
      const front = back ? matchingHairFront(back, assets) : null
      sel['hair-front'] = front?.id ?? null
    }
    const naturalSkin = skinTones.filter(c => !c.fantasy)
    const naturalHair = hairColors.filter(c => !c.fantasy)
    const skin = naturalSkin[Math.floor(Math.random() * naturalSkin.length)] // solo oficiales
    const hair = naturalHair[Math.floor(Math.random() * naturalHair.length)] // solo naturales
    setState(s => ({ ...s, selectedAssets: sel, tokens: { ...s.tokens, 'skin-color': skin.hex, 'hair-color': hair.hex } }))
  }

  async function handleExport() {
    if (!stageRef.current || exporting) return
    setExporting(true)
    // Loto de chispas sobre el avatar; el modal aparece cuando la flor se
    // desvanece (sin espera si el usuario pidió reducir animaciones)
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!calm) setLotusTick(n => n + 1)
    try {
      // exportPNG espera renders en vuelo y fusiona los grupos en un PNG estático
      const encoded = encodeState(state, assetTransform)
      const pngPromise = stageRef.current.exportPNG()
      const [url, revealLayers, code] = await Promise.all([
        pngPromise,
        stageRef.current.exportLayers().catch(() => null),
        // Código para volver a abrirlo / publicarlo en Community of Tomorrow.
        // Si tarda o falla, la carta sale igual (sin código).
        pngPromise.then(png => saveAvatarCode(encoded, state.collectionId, png)),
        new Promise(r => setTimeout(r, calm ? 0 : LOTUS_MS - 250)),
      ])
      setRevealLayers(revealLayers)
      setAvatarCode(code)
      setExportUrl(url)
      setShareUrl(`${window.location.origin}/${locale}/builder?s=${encoded}`)
    } finally {
      setExporting(false)
    }
  }

  function unlockKeyword(keywordId: string) {
    setState(s => ({
      ...s,
      unlockedKeywords: s.unlockedKeywords.includes(keywordId) ? s.unlockedKeywords : [...s.unlockedKeywords, keywordId],
    }))
    setBurstId(b => b + 1)
  }

  function startOver() {
    if (!confirm(t('startOverConfirm'))) return
    setState(buildInitialState(collection, layers, assets, defaults))
    localStorage.removeItem(WIZARD_DONE_KEY)
    setWizardStep(0)
  }


  // ── Empty state ───────────────────────────────────────
  if (!collection) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4" style={{ background: '#07070e', color: 'white' }}>
        <p className="text-6xl">🎨</p>
        <p className="text-lg font-semibold">Avatar OS</p>
        <p className="text-sm" style={{ color: 'rgba(255,255,255,0.4)' }}>No hay colecciones activas.</p>
        <Link href={`/${locale}/admin`} className="text-violet-400 text-sm hover:underline">Ir al Admin →</Link>
      </div>
    )
  }

  // ── Pantalla de bienvenida ─────────────────────────────
  if (showWelcome) {
    return (
      <WelcomeScreen
        locale={locale}
        onLocaleChange={changeLocale}
        collection={collection}
        layers={layers}
        assets={assets}
        settings={settings ?? null}
        onEnter={unlock => {
          if (unlock) unlockKeyword(unlock.keywordId)
          if (musicOn) startMusic()
          setShowWelcome(false)
        }}
      />
    )
  }

  // ── Render ────────────────────────────────────────────
  const activeMeta = LAYER_META[activeCat]
  return (
    <div className="av-app h-screen flex flex-col overflow-hidden select-none relative">
      <TechBackdrop />

      <div className="relative z-10 flex-1 flex flex-col overflow-hidden av-boot">
      {/* HEADER */}
      <header className="relative shrink-0 flex items-center justify-between px-4 lg:px-6 h-14 av-glass border-x-0 border-t-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="av-ring w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'linear-gradient(140deg, rgba(245,194,90,0.25), rgba(232,137,43,0.35))' }}>
            <IconSparkles size={16} style={{ color: '#fde6aa' }} />
          </div>
          <div className="min-w-0">
            <p className="av-display text-sm font-bold leading-none truncate">CASTELLS <span className="av-grad-text">S6</span></p>
            <p className="av-mono text-[8px] leading-none mt-1 truncate uppercase" style={{ color: 'var(--av-text-dim)' }}>Pursuit of Consciencia</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={startOver} title={t('startOver')} aria-label={t('startOver')} className="av-chip w-8 h-8 rounded-xl flex items-center justify-center">
            <IconReset size={15} />
          </button>
          <button
            onClick={toggleMusic}
            aria-label={musicOn ? t('musicOn') : t('musicOff')}
            title={musicOn ? t('musicOn') : t('musicOff')}
            aria-pressed={musicOn}
            className={`av-chip w-8 h-8 rounded-xl flex items-center justify-center ${musicOn ? 'is-on' : ''}`}
          >
            {musicOn ? <IconMusic size={15} /> : <IconMute size={15} />}
          </button>
          <LocaleSwitcher locale={locale} onChange={changeLocale} />
          <button
            onClick={handleExport}
            disabled={missingRequiredKeys.length > 0 || exporting}
            title={missingRequiredKeys.length > 0 ? t('requiredHint') : undefined}
            className="hidden lg:flex av-btn-primary text-xs font-semibold px-4 h-8 rounded-xl items-center gap-1.5 disabled:cursor-not-allowed"
          >
            <IconSparkles size={14} /> {exporting ? '…' : t('createPfp')}
          </button>
        </div>
      </header>

      {/* BODY — vertical on mobile, horizontal on desktop */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">

        {/* CANVAS — protagonista */}
        <div className="h-[36vh] shrink-0 lg:h-auto lg:flex-1 flex flex-col items-center justify-center px-6 pt-5 pb-7 lg:p-12 relative">
          <div className="relative h-full aspect-square max-h-full max-w-full">
            {/* arco dorado — motivo del escenario Consciencia */}
            <div className="av-arch hidden min-[380px]:block" style={{ width: '122%', top: '-16%', bottom: '8%' }} />
            {/* halo */}
            <div className="absolute -inset-6 rounded-full blur-3xl fx-breathe" style={{ background: 'radial-gradient(circle, rgba(232,137,43,0.9), rgba(245,194,90,0.35) 45%, transparent 70%)' }} />
            {/* esquinas HUD */}
            <span className="av-hud tl" /><span className="av-hud tr" /><span className="av-hud bl" /><span className="av-hud br" />
            <div
              className={`av-ring av-scan relative w-full h-full rounded-[26px] lg:rounded-[34px] overflow-hidden ${popTick % 2 ? 'fx-pop-a' : 'fx-pop-b'}`}
              style={{ boxShadow: '0 30px 80px rgba(0,0,0,0.85), 0 0 60px rgba(190,58,40,0.25)', '--av-ring-w': '2px' } as React.CSSProperties}
            >
              <AvatarStage
                ref={stageRef}
                state={state}
                layers={layers.filter(l => !hiddenLayers.has(l.layerKey))}
                assets={canvasAssets}
              />
              {popTick > 0 && <span key={popTick} className="av-flash" />}
            </div>
            {popTick > 0 && <DustBurst key={`dust-${popTick}`} />}
            {burstId > 0 && <ConfettiBurst key={burstId} />}
            {lotusTick > 0 && <LotusBurst key={`lotus-${lotusTick}`} />}

            {/* etiqueta en vivo */}
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 av-glass rounded-full px-2.5 py-1 flex items-center gap-1.5 whitespace-nowrap">
              <span className="av-dot" />
              <span className="av-mono text-[9px] uppercase" style={{ color: '#fde6aa' }}>{activeMeta ? pickLang(activeMeta, locale) : 'Avatar'}</span>
            </div>

            <button
              onClick={randomize}
              className="absolute -bottom-4 left-1/2 -translate-x-1/2 z-10 av-glass av-btn-ghost rounded-full pl-2.5 pr-3.5 h-8 flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap"
              style={{ boxShadow: '0 8px 24px rgba(0,0,0,0.5)' }}
            >
              <span key={diceTick} className={diceTick > 0 ? 'fx-dice' : undefined} style={{ color: 'var(--av-cyan)', display: 'inline-flex' }}><IconDice size={15} /></span>
              {t('random')}
            </button>
          </div>
        </div>

        {/* CONTROL PANEL — bottom sheet on mobile, right sidebar on desktop */}
        <aside className="av-sheet av-glass relative flex-1 flex flex-col lg:w-[360px] lg:shrink-0 lg:flex-none overflow-hidden rounded-t-[28px] lg:rounded-none lg:border-y-0 lg:border-r-0 border-b-0">
          {/* línea de luz superior */}
          <div className="absolute top-0 left-8 right-8 h-px" style={{ background: 'linear-gradient(90deg, transparent, rgba(245,194,90,0.7), rgba(232,120,154,0.7), transparent)' }} />
          <div className="shrink-0 flex justify-center pt-2 pb-0.5 lg:hidden">
            <div className="w-10 h-1 rounded-full" style={{ background: 'rgba(233,200,140,0.25)' }} />
          </div>

          {wizardStep !== null && wizardSteps[wizardStep] ? (<>
            {/* ── RUTA GUIADA (primera visita) ── */}
            <div className="shrink-0 px-4 pt-3 pb-3">
              <div className="flex items-center justify-between mb-2.5">
                <p className="av-mono text-[9px] uppercase" style={{ color: 'var(--av-cyan)' }}>
                  {t('step')} {String(wizardStep + 1).padStart(2, '0')} / {String(wizardSteps.length).padStart(2, '0')}
                </p>
                <button onClick={finishWizard} className="av-mono text-[9px] uppercase fx-tap flex items-center gap-1" style={{ color: 'var(--av-text-dim)' }}>
                  {t('skipGuide')} <IconArrowRight size={11} />
                </button>
              </div>
              <div className="flex gap-1">
                {wizardSteps.map((_, i) => (
                  <div key={i} className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.07)' }}>
                    <div className="h-full rounded-full transition-all duration-500" style={{ width: i <= wizardStep ? '100%' : '0%', background: 'var(--av-grad)', boxShadow: '0 0 8px rgba(245,194,90,0.7)' }} />
                  </div>
                ))}
              </div>
              <div key={`wt-${wizardStep}`} className="flex items-center gap-2.5 mt-3.5 av-rise">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'linear-gradient(140deg, rgba(245,194,90,0.18), rgba(232,137,43,0.28))', boxShadow: 'inset 0 0 0 1px rgba(233,200,140,0.3)', color: '#fde6aa' }}>
                  <LayerIcon layerKey={wizardSteps[wizardStep].keys[0]} size={18} />
                </div>
                <p className="text-base font-semibold text-white leading-tight">{pickLang(wizardSteps[wizardStep], locale)}</p>
              </div>
            </div>

            {/* Contenido del paso */}
            <div key={`wiz-${wizardStep}`} className="flex-1 overflow-y-auto px-4 pb-3 space-y-5 fx-slide-up">
              {wizardSteps[wizardStep].keys
                .filter(k => visibleLayers.some(l => l.layerKey === k) && assets.some(a => a.layerKey === k))
                .map(k => {
                  const stepLayer = layers.find(l => l.layerKey === k)
                  return (
                    <div key={k}>
                      {wizardSteps[wizardStep].keys.length > 1 && stepLayer && (
                        <Divider label={pickLang(LAYER_META[stepLayer.layerKey] ?? { es: stepLayer.labelEs, en: stepLayer.labelEn, nl: stepLayer.labelEn, fr: stepLayer.labelEn }, locale)} />
                      )}
                      <div className={wizardSteps[wizardStep].keys.length > 1 ? 'mt-3' : ''}>
                      <LayerPanel
                        categoryKey={k}
                        layers={layers}
                        assets={assets}
                        state={state}
                        onSelectAsset={selectAsset}
                        onSelectHair={selectHair}
                        onSkinChange={hex => setToken('skin-color', hex)}
                        onHairColorChange={hex => setToken('hair-color', hex)}
                        onExtraColorChange={(key, hex) => setToken(key, hex)}
                        assetTransform={assetTransform}
                        onAssetTransform={(id, tr) => setAssetTransform(p => ({ ...p, [id]: tr }))}
                        colorUnlocks={colorUnlocks}
                        masterKeywordIds={masterKeywordIds}
                        skinTones={skinTones}
                        hairColors={hairColors}
                        basicPalette={basicPalette}
                        locale={locale}
                      />
                      </div>
                    </div>
                  )
                })}
            </div>

            {/* Navegación del wizard */}
            <div className="shrink-0 px-4 pb-4 pt-2 flex gap-2">
              {wizardStep > 0 && (
                <button
                  onClick={() => setWizardStep(wizardStep - 1)}
                  aria-label="←"
                  className="av-btn-ghost w-12 h-12 rounded-2xl flex items-center justify-center"
                >
                  <IconArrowLeft size={18} />
                </button>
              )}
              <button
                onClick={nextWizardStep}
                disabled={currentStepMissing.length > 0}
                title={currentStepMissing.length > 0 ? t('requiredHint') : undefined}
                className="av-btn-primary flex-1 h-12 text-sm font-semibold rounded-2xl flex items-center justify-center gap-2 disabled:cursor-not-allowed"
              >
                {wizardStep === wizardSteps.length - 1
                  ? <><IconSparkles size={16} /> {t('doneCustomize')}</>
                  : <>{t('next')} <IconArrowRight size={16} /></>}
              </button>
            </div>
            {currentStepMissing.length > 0 && (
              <p className="text-[10px] text-center pb-3 px-3 -mt-1" style={{ color: '#fda4af' }}>
                {t('requiredHint')}
              </p>
            )}
          </>) : (<>

          {/* Tab bar — horizontally scrollable */}
          <div className="shrink-0 overflow-x-auto av-noscroll" style={{ borderBottom: '1px solid var(--av-line)' }}>
            <div className="flex gap-1 px-3 py-2 min-w-max">
              {visibleLayers.map(layer => {
                if (hiddenLayers.has(layer.layerKey)) return null
                const m        = LAYER_META[layer.layerKey]
                const isActive = activeCat === layer.layerKey
                const hasSelection = !!state.selectedAssets[layer.layerKey]
                return (
                  <button
                    key={layer.layerKey}
                    onClick={() => setActiveCat(layer.layerKey)}
                    aria-pressed={isActive}
                    className={`av-tab flex flex-col items-center gap-1 w-[62px] pt-2 pb-2.5 rounded-2xl shrink-0 ${isActive ? 'is-active' : ''}`}
                  >
                    {hasSelection && (
                      <span className="absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full" style={{ background: isActive ? 'var(--av-cyan)' : 'rgba(233,200,140,0.5)', boxShadow: isActive ? '0 0 6px var(--av-cyan)' : 'none' }} />
                    )}
                    <span className="av-tab-icon transition-all"><LayerIcon layerKey={layer.layerKey} size={20} /></span>
                    <span className="text-[9px] font-medium whitespace-nowrap">
                      {m ? pickLang(m, locale) : (locale === 'es' ? layer.labelEs : layer.labelEn)}
                    </span>
                    {isActive && <span className="av-tab-bar" />}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Tab content — key por tab para animar la entrada al cambiar */}
          <div key={activeCat} className="flex-1 overflow-y-auto p-4 space-y-5 fx-slide-up">
            <LayerPanel
              categoryKey={activeCat}
              layers={layers}
              assets={assets}
              state={state}
              onSelectAsset={selectAsset}
              onSelectHair={selectHair}
              onSkinChange={hex => setToken('skin-color', hex)}
              onHairColorChange={hex => setToken('hair-color', hex)}
              onExtraColorChange={(key, hex) => setToken(key, hex)}
              assetTransform={assetTransform}
              onAssetTransform={(id, tr) => setAssetTransform(p => ({ ...p, [id]: tr }))}
              colorUnlocks={colorUnlocks}
              masterKeywordIds={masterKeywordIds}
              skinTones={skinTones}
              hairColors={hairColors}
              basicPalette={basicPalette}
              locale={locale}
            />
          </div>

          {/* Keyword section */}
          <div className="shrink-0 px-4 pt-3 pb-2" style={{ borderTop: '1px solid var(--av-line)' }}>
            <KeywordSection
              collectionId={collection.id}
              state={state}
              onUnlock={unlockKeyword}
              locale={locale}
            />
          </div>

          {/* Export CTA */}
          <div className="shrink-0 px-4 pb-4">
            {missingRequiredKeys.length > 0 && (
              <p className="text-[10px] text-center pb-2" style={{ color: '#fda4af' }}>
                {t('requiredHint')}
              </p>
            )}
            <button
              onClick={handleExport}
              disabled={missingRequiredKeys.length > 0 || exporting}
              title={missingRequiredKeys.length > 0 ? t('requiredHint') : undefined}
              className="av-btn-primary w-full h-12 text-sm font-semibold rounded-2xl flex items-center justify-center gap-2 disabled:cursor-not-allowed"
            >
              <IconSparkles size={16} /> {exporting ? t('generating') : t('createMyPfp')}
            </button>
            <button
              onClick={startOver}
              className="w-full text-[11px] font-medium py-2 mt-1 rounded-xl fx-tap flex items-center justify-center gap-1.5"
              style={{ color: 'var(--av-text-dim)' }}
            >
              <IconReset size={12} /> {t('startOver')}
            </button>
            <div className="mt-0.5"><Credits locale={locale} /></div>
          </div>
          </>)}
        </aside>
      </div>
      </div>

      {exportUrl && (
        <ExportModal
          dataUrl={exportUrl}
          layers={revealLayers ?? undefined}
          code={avatarCode ?? undefined}
          shareUrl={shareUrl ?? undefined}
          collectionName={collection?.name ?? 'Avatar OS'}
          creatorName={settings?.creatorName ?? null}
          locale={locale}
          onClose={() => { setExportUrl(null); setShareUrl(null) }}
        />
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════
// LayerPanel — contenido de la pestaña activa
// ══════════════════════════════════════════════════════════
interface LayerPanelProps {
  categoryKey:         string
  layers:              Layer[]
  assets:              Asset[]
  state:               AvatarState
  onSelectAsset:       (key: string, id: string | null) => void
  onSelectHair:        (id: string | null) => void
  onSkinChange:        (hex: string) => void
  onHairColorChange:   (hex: string) => void
  onExtraColorChange:  (key: string, hex: string) => void
  assetTransform:      Record<string, AssetTransform>
  onAssetTransform:    (assetId: string, transform: AssetTransform) => void
  colorUnlocks:        ColorUnlock[]
  masterKeywordIds:    string[]
  skinTones:           Swatch[]
  hairColors:          Swatch[]
  basicPalette:        string[]
  locale:              string
}

function LayerPanel({ categoryKey, layers, assets, state, onSelectAsset, onSelectHair, onSkinChange, onHairColorChange, onExtraColorChange, assetTransform, onAssetTransform, colorUnlocks, masterKeywordIds, skinTones, hairColors, basicPalette, locale }: LayerPanelProps) {
  const t = makeT(locale)
  const layer = layers.find(l => l.layerKey === categoryKey)

  // Assets visibles (públicos + keyword desbloqueadas)
  const layerAssets = assets.filter(a => a.layerKey === categoryKey && isAssetUnlocked(a, state, masterKeywordIds))

  const selectedId = state.selectedAssets[categoryKey] ?? null

  // ── CABEZA: tonos de piel primero, luego la forma ─────
  if (categoryKey === 'head') {
    return (
      <div className="space-y-5">
        <ColorSwatchPicker
          label={t('skinTone')}
          value={state.tokens['skin-color']}
          swatches={skinTones}
          onChange={onSkinChange}
          locale={locale}
          size="lg"
        />

        <AssetGrid
          assets={layerAssets}
          selectedId={selectedId}
          optional={layer?.optional ?? false}
          onSelect={id => onSelectAsset('head', id)}
          locale={locale}
        />
        <AssetFitControls layerKey="head" assets={assets} layers={layers} state={state} assetTransform={assetTransform} onAssetTransform={onAssetTransform} locale={locale} />
      </div>
    )
  }

  // ── CABELLO: frente + color + trasero en un solo panel ──
  if (categoryKey === 'hair-back') {
    const hairFrontAssets = assets.filter(a => a.layerKey === 'hair-front' && isAssetUnlocked(a, state, masterKeywordIds))
    const hairFrontId = state.selectedAssets['hair-front'] ?? null

    function handleHairFront(assetId: string | null) {
      onSelectAsset('hair-front', assetId)
      if (assetId) {
        const a = assets.find(x => x.id === assetId)
        if (a?.suggestedColor) onHairColorChange(a.suggestedColor)
      }
    }

    function handleHairBack(assetId: string | null) {
      onSelectAsset('hair-back', assetId)
      if (assetId) {
        const a = assets.find(x => x.id === assetId)
        if (a?.suggestedColor) onHairColorChange(a.suggestedColor)
      }
    }

    return (
      <div className="space-y-5">

        {/* COLOR — paleta básica + rueda de color */}
        <ColorSwatchPicker
          label={t('hairColor')}
          value={state.tokens['hair-color']}
          swatches={hairColors}
          onChange={onHairColorChange}
          locale={locale}
          size="lg"
        />

        {/* FRENTE */}
        <div>
          <div className="mb-3"><Divider label={t('front')} /></div>
          <AssetGrid
            assets={hairFrontAssets}
            selectedId={hairFrontId}
            optional={true}
            onSelect={handleHairFront}
            locale={locale}
          />
          <AssetFitControls layerKey="hair-front" assets={assets} layers={layers} state={state} assetTransform={assetTransform} onAssetTransform={onAssetTransform} locale={locale} />
        </div>

        {/* TRASERO */}
        <div>
          <Divider label={t('back')} />
          <div className="mt-3">
            <AssetGrid
              assets={layerAssets}
              selectedId={selectedId}
              optional={layer?.optional ?? false}
              onSelect={handleHairBack}
              locale={locale}
            />
          </div>
          <AssetFitControls layerKey="hair-back" assets={assets} layers={layers} state={state} assetTransform={assetTransform} onAssetTransform={onAssetTransform} locale={locale} />
        </div>

      </div>
    )
  }

  // ── CAPAS CON COLOR DESBLOQUEABLE (color_unlocks) ─────
  const activeUnlocks = getActiveColorUnlocks(colorUnlocks, state, masterKeywordIds, assets, layers, categoryKey)
  // Una sola fila de color por región: las reglas "swatches" y "wheel" de una
  // misma región se fusionan — siempre se ofrece paleta + color personalizado
  const regions: { role: string; swatches: string[] }[] = []
  for (const u of activeUnlocks) {
    const r = regions.find(x => x.role === u.targetRole)
    const sw = u.swatches ?? []
    if (r) r.swatches = [...new Set([...r.swatches, ...sw])]
    else regions.push({ role: u.targetRole, swatches: [...sw] })
  }
  if (activeUnlocks.length > 0) {
    return (
      <div className="space-y-5">
        <AssetGrid
          assets={layerAssets}
          selectedId={selectedId}
          optional={layer?.optional ?? false}
          onSelect={id => onSelectAsset(categoryKey, id)}
          locale={locale}
        />
        <AssetFitControls layerKey={categoryKey} assets={assets} layers={layers} state={state} assetTransform={assetTransform} onAssetTransform={onAssetTransform} locale={locale} />
        {regions.map(({ role, swatches }) => {
          const tokenKey = `unlock:${categoryKey}:${role}`
          // Con varias regiones de color (ej. "Marco" + "Lente" en unos lentes)
          // se usa la etiqueta detectada de cada región en vez de "Color"
          const selectedAsset = selectedId ? assets.find(a => a.id === selectedId) : undefined
          const roleLabel = selectedAsset?.colorMap.find(c => c.role === role)?.label
          const label = regions.length > 1 && roleLabel ? roleLabel : t('color')
          return (
            <ColorSwatchPicker
              key={role}
              label={label}
              value={state.tokens[tokenKey]}
              swatches={[...new Set([...swatches, ...basicPalette].map(h => h.toUpperCase()))].map(hex => ({ hex }))}
              onChange={hex => onExtraColorChange(tokenKey, hex)}
              locale={locale}
            />
          )
        })}
      </div>
    )
  }

  // ── OTRAS CAPAS: grid de assets + ajuste si el asset elegido lo permite ──
  return (
    <div className="space-y-5">
      <AssetGrid
        assets={layerAssets}
        selectedId={selectedId}
        optional={layer?.optional ?? false}
        onSelect={id => onSelectAsset(categoryKey, id)}
        locale={locale}
      />
      <AssetFitControls layerKey={categoryKey} assets={assets} layers={layers} state={state} assetTransform={assetTransform} onAssetTransform={onAssetTransform} locale={locale} />
    </div>
  )
}

// Muestra los controles de escala/posición si el asset SELECCIONADO en esta
// capa lo permite — explícitamente (allowTransform=true) o heredado del
// default de su capa (layer.positionEditable) cuando el asset no lo anula
// (allowTransform=null). Reutilizable en cualquier categoría, no solo
// cabello, para no requerir una excepción de UI por cada asset.
function AssetFitControls({ layerKey, assets, layers, state, assetTransform, onAssetTransform, locale }: {
  layerKey:         string
  assets:           Asset[]
  layers:           Layer[]
  state:            AvatarState
  assetTransform:   Record<string, AssetTransform>
  onAssetTransform: (assetId: string, transform: AssetTransform) => void
  locale:           string
}) {
  const selectedId = state.selectedAssets[layerKey] ?? null
  const asset = selectedId ? assets.find(a => a.id === selectedId) : undefined
  if (!asset) return null
  const layer = layers.find(l => l.layerKey === layerKey)
  const allowed = asset.allowTransform ?? layer?.positionEditable ?? false
  if (!allowed) return null
  return (
    <HairFitControls
      asset={asset}
      value={assetTransform[asset.id] ?? asset.transform}
      onChange={tr => onAssetTransform(asset.id, tr)}
      locale={locale}
    />
  )
}

// ══════════════════════════════════════════════════════════
// AssetGrid
// ══════════════════════════════════════════════════════════
function AssetGrid({ assets, selectedId, optional, onSelect, locale }: {
  assets:     Asset[]
  selectedId: string | null
  optional:   boolean
  onSelect:   (id: string | null) => void
  locale?:    string
}) {
  if (assets.length === 0) {
    return (
      <p className="av-mono text-[10px] uppercase py-6 text-center" style={{ color: 'var(--av-text-dim)' }}>{makeT(locale ?? 'es')('noOptions')}</p>
    )
  }

  return (
    <div className="grid grid-cols-4 gap-2.5 lg:grid-cols-3 lg:gap-3">
      {optional && (
        <button
          onClick={() => onSelect(null)}
          aria-label={makeT(locale ?? 'es')('none')}
          aria-pressed={selectedId === null}
          className={`av-tile aspect-square rounded-2xl flex items-center justify-center fx-item-in ${selectedId === null ? 'is-active av-ring' : ''}`}
          style={{ background: 'rgba(255,255,255,0.03)' }}
        >
          <IconNone size={22} style={{ color: selectedId === null ? 'var(--av-cyan)' : 'rgba(245,232,210,0.35)' }} />
        </button>
      )}

      {assets.map((asset, i) => {
        const isActive = selectedId === asset.id
        return (
          <button
            key={asset.id}
            onClick={() => onSelect(asset.id)}
            aria-label={asset.name}
            aria-pressed={isActive}
            className={`av-tile aspect-square rounded-2xl overflow-hidden fx-item-in ${isActive ? 'is-active av-ring' : ''}`}
            style={{ animationDelay: `${Math.min(i * 30, 360)}ms` }}
          >
            {asset.cdnUrl && <Thumb src={pickThumb(asset)} alt={asset.name} />}
            {asset.keywordId && (
              <span className="absolute top-1 left-1 z-[3] w-4 h-4 rounded-full flex items-center justify-center" style={{ background: 'rgba(24,10,12,0.7)', color: '#e8892b' }}>
                <IconKey size={9} />
              </span>
            )}
            {isActive && (
              <span className="absolute bottom-1.5 right-1.5 z-[3] w-5 h-5 rounded-full flex items-center justify-center fx-item-in" style={{ background: 'var(--av-grad)', boxShadow: '0 0 10px rgba(245,194,90,0.8)' }}>
                <IconCheck size={12} strokeWidth={3} style={{ color: '#180a0c' }} />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function Thumb({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <>
      {!loaded && <span className="absolute inset-0 animate-pulse" style={{ background: 'linear-gradient(135deg, rgba(245,194,90,0.08), rgba(232,137,43,0.08))' }} />}
      <Image
        src={src} alt={alt} fill unoptimized
        className="object-cover transition-opacity duration-200"
        style={{ opacity: loaded ? 1 : 0 }}
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
      />
    </>
  )
}

// ══════════════════════════════════════════════════════════
// KeywordSection — siempre visible al fondo del panel
// ══════════════════════════════════════════════════════════
interface KeywordSectionProps {
  collectionId: string
  state:        AvatarState
  onUnlock:     (id: string) => void
  locale:       string
}

function KeywordSection({ collectionId, state, onUnlock, locale }: KeywordSectionProps) {
  const [open, setOpen]     = useState(false)
  const [value, setValue]   = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'ok' | 'err'>('idle')
  const [label, setLabel]   = useState('')
  const t = makeT(locale)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!value.trim()) return
    setStatus('loading')
    const res  = await fetch(`/api/keywords?keyword=${encodeURIComponent(value.trim().toUpperCase())}&collectionId=${collectionId}`)
    const data = await res.json()
    if (data.valid) {
      setLabel(data.keyword.label)
      onUnlock(data.keyword.id)
      setStatus('ok')
      setValue('')
      setTimeout(() => { setOpen(false); setStatus('idle') }, 1200)
    } else {
      setStatus('err')
      setTimeout(() => setStatus('idle'), 2000)
    }
  }

  return (
    <div>
      {open ? (
        <form onSubmit={handleSubmit} className="flex gap-2 fx-fade-in">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--av-cyan)' }}><IconKey size={14} /></span>
            <input
              autoFocus
              type="text"
              value={value}
              onChange={e => setValue(e.target.value.toUpperCase())}
              placeholder={t('secretCode')}
              disabled={status === 'loading'}
              className="av-input av-mono w-full text-xs rounded-xl pl-9 pr-3 h-10"
              style={status === 'err' ? { borderColor: 'rgba(244,63,94,0.7)' } : status === 'ok' ? { borderColor: 'rgba(79,191,159,0.7)' } : undefined}
            />
          </div>
          <button
            type="submit"
            disabled={status === 'loading'}
            className="av-btn-primary text-xs font-semibold px-3.5 h-10 rounded-xl shrink-0 flex items-center gap-1"
            style={status === 'ok' ? { background: '#059669' } : status === 'err' ? { background: '#e11d48' } : undefined}
          >
            {status === 'loading' ? '…' : status === 'ok' ? <IconCheck size={14} /> : status === 'err' ? <IconClose size={14} /> : t('unlock')}
          </button>
          <button type="button" aria-label="✕" onClick={() => { setOpen(false); setValue(''); setStatus('idle') }} className="av-chip w-10 h-10 rounded-xl flex items-center justify-center shrink-0"><IconClose size={14} /></button>
        </form>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => setOpen(true)}
            className="av-chip text-[11px] h-8 px-3 rounded-full flex items-center gap-1.5"
          >
            <IconKey size={13} /> {t('haveSecretCode')}
          </button>
          {state.unlockedKeywords.length > 0 && (
            <span className="av-mono text-[9px] uppercase h-6 px-2.5 rounded-full flex items-center gap-1" style={{ background: 'rgba(79,191,159,0.12)', color: '#8fdcc4', border: '1px solid rgba(79,191,159,0.3)' }}>
              <IconUnlock size={11} /> {state.unlockedKeywords.length} {t('keysUnlocked')}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════
// LocaleSwitcher — selector de idioma (es/en/nl/fr)
// ══════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════
// HairFitControls — escala/posición para cabello frontal
// que el admin marcó como allowTransform (algunas cabezas lo necesitan)
// ══════════════════════════════════════════════════════════
function HairFitControls({ asset, value, onChange, locale }: {
  asset:    Asset
  value:    AssetTransform
  onChange: (t: AssetTransform) => void
  locale:   string
}) {
  const t = makeT(locale)
  const isDefault = value.scale === 1 && value.offsetX === 0 && value.offsetY === 0

  function set(key: keyof AssetTransform, v: number) {
    onChange({ ...value, [key]: v })
  }

  return (
    <div className="mt-3 p-3.5 rounded-2xl space-y-3 fx-fade-in av-glass">
      <div className="flex items-center justify-between">
        <p className="av-mono text-[9px] font-semibold uppercase" style={{ color: 'var(--av-cyan)' }}>
          ◆ {t('adjustFit')}
        </p>
        {!isDefault && (
          <button onClick={() => onChange({ scale: 1, offsetX: 0, offsetY: 0 })} className="av-mono text-[9px] flex items-center gap-1" style={{ color: 'var(--av-text-dim)' }}>
            ↩ {t('resetAdjustment')}
          </button>
        )}
      </div>
      <FitSlider label={`${t('scale')}  ${value.scale.toFixed(2)}×`} min={0.5} max={1.8} step={0.01} value={value.scale} onChange={v => set('scale', v)} />
      <FitSlider label={`${t('positionX')}  ${value.offsetX > 0 ? '+' : ''}${value.offsetX}px`} min={-200} max={200} step={4} value={value.offsetX} onChange={v => set('offsetX', v)} />
      <FitSlider label={`${t('positionY')}  ${value.offsetY > 0 ? '+' : ''}${value.offsetY}px`} min={-200} max={200} step={4} value={value.offsetY} onChange={v => set('offsetY', v)} />
    </div>
  )
}

function FitSlider({ label, min, max, step, value, onChange }: {
  label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void
}) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <div>
      <p className="av-mono text-[9px] mb-1.5" style={{ color: 'var(--av-text-dim)' }}>{label}</p>
      <input
        type="range"
        min={min} max={max} step={step}
        value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        className="av-range w-full cursor-pointer"
        style={{ background: `linear-gradient(to right, #f5c25a, #e8892b ${pct}%, rgba(255,255,255,0.1) ${pct}%)` }}
      />
    </div>
  )
}

// ── Divider util ──────────────────────────────────────────
function Divider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-px" style={{ background: 'linear-gradient(90deg, transparent, rgba(232,137,43,0.4))' }} />
      <span className="av-mono text-[9px] font-semibold uppercase shrink-0" style={{ color: '#e8892b' }}>◆ {label} ◆</span>
      <div className="flex-1 h-px" style={{ background: 'linear-gradient(90deg, rgba(232,137,43,0.4), transparent)' }} />
    </div>
  )
}
