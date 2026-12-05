// Iconos de línea propios (24×24, trazo 1.75) — reemplazan los emojis del
// builder para un look consistente y nítido en cualquier pantalla.
import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement> & { size?: number }

function Svg({ size = 18, children, ...rest }: P & { children: React.ReactNode }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" {...rest}
    >
      {children}
    </svg>
  )
}

export const IconSparkles = (p: P) => <Svg {...p}><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /><path d="M5 2.5l.6 1.4L7 4.5l-1.4.6L5 6.5l-.6-1.4L3 4.5l1.4-.6z" /></Svg>
export const IconDice = (p: P) => <Svg {...p}><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="8" cy="8" r="1.2" fill="currentColor" stroke="none" /><circle cx="16" cy="8" r="1.2" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" /><circle cx="8" cy="16" r="1.2" fill="currentColor" stroke="none" /><circle cx="16" cy="16" r="1.2" fill="currentColor" stroke="none" /></Svg>
export const IconReset = (p: P) => <Svg {...p}><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></Svg>
export const IconMusic = (p: P) => <Svg {...p}><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></Svg>
export const IconMute = (p: P) => <Svg {...p}><path d="M11 5L6 9H2v6h4l5 4z" /><path d="M22 9l-6 6M16 9l6 6" /></Svg>
export const IconKey = (p: P) => <Svg {...p}><circle cx="7.5" cy="15.5" r="4.5" /><path d="M10.7 12.3L21 2M17 6l3 3M14 9l2 2" /></Svg>
export const IconUnlock = (p: P) => <Svg {...p}><rect x="4" y="11" width="16" height="10" rx="2.5" /><path d="M8 11V7a4 4 0 0 1 7.8-1.2" /></Svg>
export const IconShare = (p: P) => <Svg {...p}><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" /></Svg>
export const IconDownload = (p: P) => <Svg {...p}><path d="M12 3v12M7 10l5 5 5-5" /><path d="M5 21h14" /></Svg>
export const IconFrameImg = (p: P) => <Svg {...p}><rect x="3" y="3" width="18" height="18" rx="2" /><rect x="7" y="7" width="10" height="10" rx="1" /></Svg>
export const IconClose = (p: P) => <Svg {...p}><path d="M18 6L6 18M6 6l12 12" /></Svg>
export const IconArrowRight = (p: P) => <Svg {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>
export const IconArrowLeft = (p: P) => <Svg {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></Svg>
export const IconCheck = (p: P) => <Svg {...p}><path d="M20 6L9 17l-5-5" /></Svg>
export const IconNone = (p: P) => <Svg {...p}><circle cx="12" cy="12" r="8" /><path d="M6.5 17.5l11-11" /></Svg>
export const IconGlobe = (p: P) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></Svg>

// ── Capas ─────────────────────────────────────────────────
const LBackground = (p: P) => <Svg {...p}><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="9.5" r="1.6" /><path d="M21 16l-5-5-9 9" /></Svg>
const LExpression = (p: P) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M8 14.5s1.5 2 4 2 4-2 4-2" /><path d="M9 9.5h.01M15 9.5h.01" strokeWidth={2.5} /></Svg>
const LHair = (p: P) => <Svg {...p}><path d="M5 14c0-5 3-9 7-9s7 4 7 9" /><path d="M5 14c1-3 3.5-5 7-5.5M19 14c-.8-2.4-2.4-4-4.6-4.9" /><path d="M5 14v5M19 14v5" /></Svg>
const LHead = (p: P) => <Svg {...p}><circle cx="12" cy="8" r="4.5" /><path d="M4 21a8 8 0 0 1 16 0" /></Svg>
const LBody = (p: P) => <Svg {...p}><circle cx="12" cy="4.5" r="2" /><path d="M12 7v7M7 10h10M12 14l-3 7M12 14l3 7" /></Svg>
const LShirt = (p: P) => <Svg {...p}><path d="M8 3l-5 3 2 4 2.5-1V21h9V9l2.5 1 2-4-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z" /></Svg>
const LJacket = (p: P) => <Svg {...p}><path d="M8 3L3 6.5V21h6V11M16 3l5 3.5V21h-6V11" /><path d="M8 3l4 6 4-6M12 9v12" /></Svg>
const LAccessory = (p: P) => <Svg {...p}><circle cx="6.5" cy="14" r="3.5" /><circle cx="17.5" cy="14" r="3.5" /><path d="M10 14h4M3 13l1.5-5M21 13l-1.5-5" /></Svg>
const LMask = (p: P) => <Svg {...p}><path d="M3 7c3-1.5 6-1.5 9 0 3-1.5 6-1.5 9 0 0 6-3 10-6 10-1.5 0-2.3-1.5-3-3-.7 1.5-1.5 3-3 3-3 0-6-4-6-10z" /><path d="M7 11h2.5M14.5 11H17" /></Svg>
const LEffect = (p: P) => <Svg {...p}><path d="M13 2L4.5 13.5H12L11 22l8.5-11.5H12z" /></Svg>
const LFrame = (p: P) => <Svg {...p}><rect x="2.5" y="2.5" width="19" height="19" rx="2" /><rect x="6" y="6" width="12" height="12" rx="1" /><path d="M2.5 2.5L6 6M21.5 2.5L18 6M2.5 21.5L6 18M21.5 21.5L18 18" /></Svg>
const LArch = (p: P) => <Svg {...p}><path d="M4 21V10a8 8 0 0 1 16 0v11" /><path d="M8 21v-9a4 4 0 0 1 8 0v9M2 21h20" /></Svg>
const LFlower = (p: P) => <Svg {...p}><circle cx="12" cy="9" r="2.2" /><path d="M12 6.8C12 4 14.5 3 15.5 4.5S14 8 12 6.8zM12 6.8C12 4 9.5 3 8.5 4.5S10 8 12 6.8zM14.2 9c2.8 0 3.8 2.5 2.3 3.5S13 11 14.2 9zM9.8 9c-2.8 0-3.8 2.5-2.3 3.5S11 11 9.8 9z" /><path d="M12 11.2V21M12 17c-2 0-3.5-1-4-2.5M12 18c2 0 3.5-1 4-2.5" /></Svg>
const LWindow = (p: P) => <Svg {...p}><path d="M5 21V9a7 7 0 0 1 14 0v12z" /><path d="M12 2v19M5 13h14" /></Svg>
const LMustache = (p: P) => <Svg {...p}><path d="M12 11c-1.5-2-4-2.5-5.5-1S5 14 2 13c1 3 4.5 4 7 2.5 1.3-.8 2.2-1.8 3-3 .8 1.2 1.7 2.2 3 3 2.5 1.5 6 .5 7-2.5-3 1-3-1.5-4.5-3S13.5 9 12 11z" /></Svg>
const LHat = (p: P) => <Svg {...p}><path d="M7 15V5.5A1.5 1.5 0 0 1 8.5 4h7A1.5 1.5 0 0 1 17 5.5V15" /><path d="M2 17.5c0-1.4 4.5-2.5 10-2.5s10 1.1 10 2.5S17.5 20 12 20 2 18.9 2 17.5z" /><path d="M7 12h10" /></Svg>
const LFolder = (p: P) => <Svg {...p}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></Svg>

const LAYER_ICONS: Record<string, (p: P) => React.ReactElement> = {
  'background': LBackground, 'emotion': LExpression, 'hair-back': LHair, 'head': LHead,
  'body': LBody, 'shirt': LShirt, 'clothes': LJacket, 'acc-front': LAccessory, 'mask': LMask,
  'effect-final': LEffect, 'frame': LFrame, 'arch': LArch, 'flower': LFlower, 'window': LWindow,
  'mustache': LMustache, 'hat': LHat,
}

export function LayerIcon({ layerKey, ...p }: P & { layerKey: string }) {
  const I = LAYER_ICONS[layerKey] ?? LFolder
  return <I {...p} />
}

// Redes / galería
export const IconInstagram = (p: P) => <Svg {...p}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" stroke="none" /></Svg>
export const IconX = (p: P) => <Svg {...p}><path d="M4 4l16 16M20 4L4 20" /></Svg>
export const IconDiscord = (p: P) => <Svg {...p}><path d="M8 7.5a15 15 0 0 1 8 0M7.5 17c3 1.3 6 1.3 9 0" /><path d="M6.5 6.5C4.5 9.5 3.6 12.6 4 16c1.4 1.1 2.8 1.8 4.2 2.2l1-1.7M17.5 6.5c2 3 2.9 6.1 2.5 9.5-1.4 1.1-2.8 1.8-4.2 2.2l-1-1.7" /><circle cx="9.3" cy="12.5" r="1.2" fill="currentColor" stroke="none" /><circle cx="14.7" cy="12.5" r="1.2" fill="currentColor" stroke="none" /></Svg>
export const IconSearch = (p: P) => <Svg {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></Svg>
