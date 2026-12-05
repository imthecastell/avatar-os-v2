import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { uploadBinary } from '@/lib/storage-upload'
import {
  generateCode, normalizeCode, cleanInstagram, cleanX, cleanDiscord, cleanName,
  type OwnedAvatar,
} from '@/lib/community'

// Avatares con código ("Community of Tomorrow").
// El código es la llave del dueño: con él se ve, se nombra y se publica.
// Todo pasa por aquí con la service-role key (la tabla no tiene políticas
// públicas), así la clave anónima no puede listar códigos.

const MAX_STATE = 16_000
const MAX_IMAGE = 2_500_000 // data URL (~1.8 MB de PNG)

type Row = {
  id: string; code: string; state: string; name: string | null; image_url: string | null
  published: boolean; published_at: string | null
  instagram: string | null; x_handle: string | null; discord: string | null
}

function toOwned(r: Row): OwnedAvatar {
  return {
    id: r.id, code: r.code, state: r.state, name: r.name, imageUrl: r.image_url,
    published: r.published, publishedAt: r.published_at,
    instagram: r.instagram, x: r.x_handle, discord: r.discord,
  }
}

const COLS = 'id, code, state, name, image_url, published, published_at, instagram, x_handle, discord'

/** Crear: { state, collectionId, image (data URL PNG), name? } → { code } */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const state: unknown = body?.state
  const image: unknown = body?.image
  if (typeof state !== 'string' || !state || state.length > MAX_STATE) {
    return NextResponse.json({ error: 'Invalid state' }, { status: 400 })
  }
  if (typeof image !== 'string' || !image.startsWith('data:image/png;base64,') || image.length > MAX_IMAGE) {
    return NextResponse.json({ error: 'Invalid image' }, { status: 400 })
  }

  const supabase = createAdminClient()
  const collectionId = typeof body.collectionId === 'string' ? body.collectionId : null

  // Reintenta ante la (muy rara) colisión de código
  let row: Row | null = null
  for (let i = 0; i < 4 && !row; i++) {
    const { data, error } = await supabase
      .from('community_avatars')
      .insert({ code: generateCode(), state, collection_id: collectionId, name: cleanName(body.name) })
      .select(COLS)
      .single()
    if (!error) row = data as Row
    else if (error.code !== '23505') return NextResponse.json({ error: error.message }, { status: 500 })
  }
  if (!row) return NextResponse.json({ error: 'Could not create code' }, { status: 500 })

  const buffer = Buffer.from(image.slice(image.indexOf(',') + 1), 'base64')
  const up = await uploadBinary(`community/${row.id}.png`, buffer, 'image/png')
  if ('publicUrl' in up) {
    await supabase.from('community_avatars').update({ image_url: up.publicUrl }).eq('id', row.id)
  }

  return NextResponse.json({ code: row.code })
}

/** Ver el propio avatar: ?code=K7Q3MX9P */
export async function GET(request: NextRequest) {
  const code = normalizeCode(new URL(request.url).searchParams.get('code') ?? '')
  if (!code) return NextResponse.json({ error: 'Invalid code' }, { status: 400 })

  const supabase = createAdminClient()
  const { data, error } = await supabase.from('community_avatars').select(COLS).eq('code', code).maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(toOwned(data as Row))
}

/** Editar (dueño): { code, name?, published?, instagram?, x?, discord? } */
export async function PATCH(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const code = normalizeCode(body?.code ?? '')
  if (!code) return NextResponse.json({ error: 'Invalid code' }, { status: 400 })

  const fields: Record<string, unknown> = {}
  if ('name' in body)      fields.name      = cleanName(body.name)
  if ('instagram' in body) fields.instagram = cleanInstagram(body.instagram)
  if ('x' in body)         fields.x_handle  = cleanX(body.x)
  if ('discord' in body)   fields.discord   = cleanDiscord(body.discord)
  if ('published' in body) {
    fields.published    = !!body.published
    fields.published_at = body.published ? new Date().toISOString() : null
  }
  if (!Object.keys(fields).length) return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })

  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('community_avatars').update(fields).eq('code', code).select(COLS).maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(toOwned(data as Row))
}
