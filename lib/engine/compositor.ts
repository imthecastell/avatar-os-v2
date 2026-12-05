'use client'

import type { AvatarState, Layer, Asset } from '@/types'
import { detectEditableColors } from '@/lib/engine/asset-classifier'

export class AvatarCompositor {
  private canvas!: HTMLCanvasElement
  private ctx!:    CanvasRenderingContext2D
  private size = 2048
  private renderCache = new Map<string, ImageBitmap>()
  private svgCache    = new Map<string, string>()
  // Safari (iPad) mata la página si el consumo de memoria crece sin límite.
  // Cada bitmap cacheado pesa size²×4 bytes (16MB a 2048px), así que el caché es LRU acotado.
  private maxCacheEntries = 12
  private renderToken = 0
  // Bitmaps que el render en curso ya cargó y aún no dibuja — el LRU no debe cerrarlos
  private pinned = new Set<ImageBitmap>()

  init(canvas: HTMLCanvasElement, size = 2048) {
    this.size = size
    this.canvas = canvas
    this.canvas.width  = this.size
    this.canvas.height = this.size
    this.ctx = canvas.getContext('2d')!
  }

  private currentRender: Promise<void> = Promise.resolve()

  render(state: AvatarState, layers: Layer[], assets: Asset[]): Promise<void> {
    const p = this.doRender(state, layers, assets)
    this.currentRender = p
    return p
  }

  /** Espera a que no haya renders en vuelo — exportar durante un render captura el canvas a medio dibujar */
  async whenIdle(): Promise<void> {
    let p: Promise<void>
    do {
      p = this.currentRender
      await p.catch(() => {})
    } while (p !== this.currentRender)
  }

  private async doRender(state: AvatarState, layers: Layer[], assets: Asset[]) {
    // Se cargan todos los bitmaps ANTES de tocar el canvas y se dibuja de una
    // sola vez, solo si este sigue siendo el render más reciente. Así un render
    // viejo nunca pinta encima de uno nuevo y el canvas no queda en blanco
    // mientras baja una imagen pesada.
    const token = ++this.renderToken

    // Sort by orderIndex, then force effect-final to always render last (on top of everything)
    const baseLayers   = [...layers].sort((a, b) => a.orderIndex - b.orderIndex).filter(l => l.layerKey !== 'effect-final')
    const effectLayers = [...layers].filter(l => l.layerKey === 'effect-final')
    const sortedLayers = [...baseLayers, ...effectLayers]

    // Build a set of active mask asset IDs to skip them as regular layers
    const autoMasks = new Set<string>()
    for (const layer of sortedLayers) {
      const assetId = state.selectedAssets[layer.layerKey]
      if (!assetId) continue
      const asset = assets.find(a => a.id === assetId)
      if (asset?.maskAssetId) autoMasks.add(asset.maskAssetId)
    }

    type DrawOp = { layer: Layer; asset: Asset; bitmap: ImageBitmap; mask?: { asset: Asset; bitmap: ImageBitmap } }
    const ops: DrawOp[] = []
    this.pinned.clear()

    for (const layer of sortedLayers) {
      if (token !== this.renderToken) return
      const assetId = state.selectedAssets[layer.layerKey]
      if (!assetId) continue

      const asset = assets.find(a => a.id === assetId)
      if (!asset) continue

      // Skip assets that are being used as auto-masks by another layer
      if (autoMasks.has(asset.id)) continue

      // Un asset roto (404, SVG inválido) no debe tumbar el render completo
      try {
        const bitmap = await this.getBitmap(asset, layer, state.tokens)
        this.pinned.add(bitmap)
        let mask: DrawOp['mask']
        const maskAsset = asset.maskAssetId ? assets.find(a => a.id === asset.maskAssetId) : undefined
        if (maskAsset) {
          mask = { asset: maskAsset, bitmap: await this.getBitmap(maskAsset, layer, state.tokens) }
          this.pinned.add(mask.bitmap)
        }
        ops.push({ layer, asset, bitmap, mask })
      } catch (err) {
        console.warn(`[compositor] fallo al cargar capa "${layer.layerKey}"`, err)
      }
    }

    if (token !== this.renderToken) return
    this.ctx.clearRect(0, 0, this.size, this.size)
    for (const op of ops) {
      try {
        if (op.mask) this.drawWithMask(op.bitmap, op.asset, op.mask.bitmap, op.mask.asset, op.layer)
        else {
          this.ctx.globalCompositeOperation = op.layer.blendMode as GlobalCompositeOperation
          this.ctx.globalAlpha = op.layer.opacity ?? 1
          this.drawAsset(op.bitmap, op.asset)
        }
      } catch (err) {
        console.warn(`[compositor] fallo al dibujar capa "${op.layer.layerKey}"`, err)
      } finally {
        this.ctx.globalAlpha = 1
        this.ctx.globalCompositeOperation = 'source-over'
      }
    }
    this.pinned.clear()
  }

  // ── Draw asset with an auto-mask (hat masks hair underneath) ──────────
  private drawWithMask(bitmap: ImageBitmap, asset: Asset, maskBitmap: ImageBitmap, maskAsset: Asset, layer: Layer) {
    const { scale = 1, offsetX = 0, offsetY = 0 } = asset.transform ?? {}
    const [sw, sh] = this.fitDims(bitmap, scale)
    const x = (this.size - sw) / 2 + offsetX
    const y = (this.size - sh) / 2 + offsetY

    this.ctx.globalCompositeOperation = 'destination-out'
    const ms = maskAsset.transform?.scale ?? 1
    const [mw, mh] = this.fitDims(maskBitmap, ms)
    const mx = (this.size - mw) / 2 + (maskAsset.transform?.offsetX ?? 0)
    const my = (this.size - mh) / 2 + (maskAsset.transform?.offsetY ?? 0)
    this.ctx.drawImage(maskBitmap, mx, my, mw, mh)
    this.ctx.globalCompositeOperation = 'source-over'

    this.ctx.globalCompositeOperation = layer.blendMode as GlobalCompositeOperation
    this.ctx.globalAlpha = layer.opacity ?? 1
    this.ctx.drawImage(bitmap, x, y, sw, sh)
    this.ctx.globalAlpha = 1
    this.ctx.globalCompositeOperation = 'source-over'
  }

  // ── Generic asset draw (SVG or raster) with transform ─────────────────
  private drawAsset(bitmap: ImageBitmap, asset: Asset) {
    const { scale = 1, offsetX = 0, offsetY = 0 } = asset.transform ?? {}
    const [w, h] = this.fitDims(bitmap, scale)
    const x = (this.size - w) / 2 + offsetX
    const y = (this.size - h) / 2 + offsetY
    this.ctx.drawImage(bitmap, x, y, w, h)
  }

  // contain-fit: largest side fills this.size * scale, aspect ratio preserved
  private fitDims(bitmap: ImageBitmap, scale: number): [number, number] {
    if (bitmap.width === bitmap.height) {
      const s = this.size * scale
      return [s, s]
    }
    const fit = (this.size * scale) / Math.max(bitmap.width, bitmap.height)
    return [bitmap.width * fit, bitmap.height * fit]
  }

  // Resuelve qué hex aplica a una región del colorMap de un asset en esta capa.
  // 'skin' respeta el sistema histórico de layer.colorToken (piel/cabello,
  // siempre activo) además del nuevo desbloqueo genérico; el resto de roles
  // (primary/secondary/…) solo se recolorea vía tokens de desbloqueo
  // 'unlock:{layerKey}:{role}', escritos por el builder cuando una regla de
  // color_unlocks está activa.
  private resolveRoleColor(layer: Layer, role: string, tokens: AvatarState['tokens']): string | null {
    const unlockKey = `unlock:${layer.layerKey}:${role}`
    if (tokens[unlockKey]) return tokens[unlockKey]
    if (role === 'skin' && layer.colorToken && tokens[layer.colorToken]) return tokens[layer.colorToken]
    return null
  }

  // ── Get or build a cached ImageBitmap for any asset (LRU acotado) ─────
  private async getBitmap(asset: Asset, layer: Layer, tokens: AvatarState['tokens']): Promise<ImageBitmap> {
    const roles      = asset.colorMap?.length ? asset.colorMap.map(c => c.role) : ['skin']
    const tokenParts = roles.map(r => this.resolveRoleColor(layer, r, tokens) ?? '').join(',')
    const cacheKey   = `${asset.id}::${tokenParts}`

    const cached = this.renderCache.get(cacheKey)
    if (cached) {
      // Refrescar recencia: el Map itera en orden de inserción
      this.renderCache.delete(cacheKey)
      this.renderCache.set(cacheKey, cached)
      return cached
    }

    let bitmap: ImageBitmap

    if (asset.fileType === 'svg') {
      bitmap = await this.buildSVGBitmap(asset, layer, tokens)
    } else {
      bitmap = await this.buildImageBitmap(asset)
    }

    this.renderCache.set(cacheKey, bitmap)

    // Evict del más viejo cuando se supera el límite
    for (const key of [...this.renderCache.keys()]) {
      if (this.renderCache.size <= this.maxCacheEntries) break
      const bm = this.renderCache.get(key)!
      if (this.pinned.has(bm)) continue
      bm.close()
      this.renderCache.delete(key)
    }

    return bitmap
  }

  private async buildSVGBitmap(asset: Asset, layer: Layer, tokens: AvatarState['tokens']): Promise<ImageBitmap> {
    let svgText = this.svgCache.get(asset.cdnUrl)
    if (!svgText) {
      const res = await fetch(asset.cdnUrl)
      svgText   = await res.text()
      this.svgCache.set(asset.cdnUrl, svgText)
    }

    const colorMap = asset.colorMap?.length ? asset.colorMap : detectEditableColors(svgText)
    for (const entry of colorMap) {
      const hex = this.resolveRoleColor(layer, entry.role, tokens)
      if (hex) svgText = this.recolorSVG(svgText, entry.original, hex)
    }

    const blob = new Blob([svgText], { type: 'image/svg+xml' })
    const url  = URL.createObjectURL(blob)
    const img  = new Image()
    await new Promise<void>((resolve, reject) => {
      img.onload  = () => resolve()
      img.onerror = reject
      img.src = url
    })
    URL.revokeObjectURL(url)

    const oc  = new OffscreenCanvas(this.size, this.size)
    const ctx = oc.getContext('2d')!
    ctx.drawImage(img, 0, 0, this.size, this.size)
    return createImageBitmap(oc)
  }

  private async buildImageBitmap(asset: Asset): Promise<ImageBitmap> {
    const res  = await fetch(asset.cdnUrl)
    const blob = await res.blob()
    return createImageBitmap(blob)   // natural resolution — drawAsset handles scaling
  }

  private recolorSVG(svg: string, fromColor: string, toHex: string): string {
    const r = parseInt(toHex.slice(1, 3), 16)
    const g = parseInt(toHex.slice(3, 5), 16)
    const b = parseInt(toHex.slice(5, 7), 16)
    return svg.replaceAll(fromColor, `rgb(${r},${g},${b})`)
  }

  exportPNG(): string {
    return this.canvas.toDataURL('image/png')
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas
  }

  clearCache() {
    this.renderCache.forEach(bm => bm.close())
    this.renderCache.clear()
    this.svgCache.clear()
  }
}
