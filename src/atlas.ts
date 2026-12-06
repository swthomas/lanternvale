import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three'

export const GLYPHS = [
  'S', 's', 'A', 'a', 'T', 't', 'P', 'p',
  'I', 'i', 'N', 'n', '0', '1', '2', '3',
  '4', '5', '6', '7', '8', '9', '10',
] as const

const COLS = 8
const ROWS = 4

export function glyphIndex(glyph: string): number {
  const index = GLYPHS.indexOf(glyph as (typeof GLYPHS)[number])
  return index < 0 ? 0 : index
}

export function glyphUv(glyph: string): { u0: number; u1: number; v0: number; v1: number } {
  const index = glyphIndex(glyph)
  const col = index % COLS
  const row = Math.floor(index / COLS)
  const u0 = col / COLS
  const u1 = (col + 1) / COLS
  const v1 = 1 - row / ROWS
  const v0 = v1 - 1 / ROWS
  return { u0, u1, v0, v1 }
}

export async function makeAtlas(): Promise<CanvasTexture> {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not draw the letter atlas')
  const cellW = canvas.width / COLS
  const cellH = canvas.height / ROWS
  ctx.fillStyle = '#e7e0d4'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#24312b'
  for (let i = 0; i < GLYPHS.length; i++) {
    const glyph = GLYPHS[i]
    const col = i % COLS
    const row = Math.floor(i / COLS)
    ctx.font = glyph === '10' ? '700 68px sans-serif' : '700 90px sans-serif'
    ctx.fillText(glyph, col * cellW + cellW / 2, row * cellH + cellH / 2 + 2)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}
