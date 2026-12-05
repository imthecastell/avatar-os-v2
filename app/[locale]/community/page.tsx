import { createClient, createAdminClient } from '@/lib/supabase/server'
import { mapCollection, mapSiteSettings } from '@/lib/supabase/mappers'
import type { CommunityAvatar } from '@/lib/community'
import CommunityClient from './CommunityClient'

export const dynamic = 'force-dynamic'

export default async function CommunityPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ code?: string }>
}) {
  const { locale } = await params
  const { code } = await searchParams
  const supabase = await createClient()

  const { data: rawCollections } = await supabase
    .from('collections').select('*').eq('active', true).order('number')
  const collection = rawCollections?.[0] ? mapCollection(rawCollections[0]) : null

  let creatorName: string | null = null
  try {
    const { data } = await supabase.from('site_settings').select('*').eq('id', 1).maybeSingle()
    if (data) creatorName = mapSiteSettings(data).creatorName ?? null
  } catch { /* tabla opcional */ }

  // Solo lo publicado y no oculto por moderación — nunca el código
  let gallery: CommunityAvatar[] = []
  try {
    const { data } = await createAdminClient()
      .from('community_avatars')
      .select('id, name, image_url, instagram, x_handle, discord, published_at')
      .eq('published', true).eq('hidden', false)
      .order('published_at', { ascending: false })
      .limit(120)
    gallery = (data ?? []).map((r: Record<string, string | null>) => ({
      id: r.id!, name: r.name, imageUrl: r.image_url,
      instagram: r.instagram, x: r.x_handle, discord: r.discord, publishedAt: r.published_at,
    }))
  } catch { /* la migración 014 aún no se aplicó */ }

  return (
    <CommunityClient
      locale={locale}
      gallery={gallery}
      initialCode={code ?? null}
      collectionName={collection?.name ?? 'Avatar OS'}
      creatorName={creatorName}
    />
  )
}
