// Utilidades compartidas (cliente + servidor) de "Community of Tomorrow":
// códigos de avatar y limpieza de redes sociales.

// Sin 0/O ni 1/I/L para que el código se pueda dictar o copiar a mano sin errores
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
export const CODE_LEN = 8

export function generateCode(): string {
  const bytes = new Uint8Array(CODE_LEN)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, b => ALPHABET[b % ALPHABET.length]).join('')
}

/** "k7q3 mx9p" / "K7Q3-MX9P" → "K7Q3MX9P" (o null si no tiene forma de código) */
export function normalizeCode(input: string): string | null {
  const c = input.toUpperCase().replace(/[^0-9A-Z]/g, '')
  if (c.length !== CODE_LEN) return null
  for (const ch of c) if (!ALPHABET.includes(ch)) return null
  return c
}

/** "K7Q3MX9P" → "K7Q3-MX9P" para mostrarlo */
export function formatCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`
}

// ── Redes (todas opcionales) ──────────────────────────────
// Se guarda solo el usuario, nunca un link libre: así la galería arma las
// URLs y nadie puede colar enlaces a otros sitios.

function handleFrom(input: string, hostRe: RegExp): string {
  let v = input.trim()
  v = v.replace(/^https?:\/\//i, '').replace(/^www\./i, '')
  v = v.replace(hostRe, '')
  v = v.split(/[/?#]/)[0]
  return v.replace(/^@/, '')
}

export function cleanInstagram(input: string | null | undefined): string | null {
  if (!input) return null
  const h = handleFrom(input, /^instagram\.com\//i)
  return /^[A-Za-z0-9._]{1,30}$/.test(h) ? h : null
}

export function cleanX(input: string | null | undefined): string | null {
  if (!input) return null
  const h = handleFrom(input, /^(x|twitter)\.com\//i)
  return /^[A-Za-z0-9_]{1,15}$/.test(h) ? h : null
}

/** Discord no tiene perfiles con URL pública: se muestra el usuario como texto */
export function cleanDiscord(input: string | null | undefined): string | null {
  if (!input) return null
  const h = input.trim().replace(/^@/, '')
  return /^[a-z0-9_.]{2,32}$/i.test(h) ? h.toLowerCase() : null
}

export function cleanName(input: string | null | undefined): string | null {
  const v = (input ?? '').replace(/\s+/g, ' ').trim().slice(0, 40)
  return v || null
}

export interface CommunityAvatar {
  id:        string
  name:      string | null
  imageUrl:  string | null
  instagram: string | null
  x:         string | null
  discord:   string | null
  publishedAt: string | null
}

/** Vista del dueño (con código): incluye la combinación y si está publicado */
export interface OwnedAvatar extends CommunityAvatar {
  code:      string
  state:     string
  published: boolean
}
