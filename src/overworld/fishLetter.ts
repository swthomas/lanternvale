/** Fish sprites are drawn from this fraction of the image, facing right before any flip. */
export const FISH_DRAW_ORIGIN = { x: 0.48, y: 0.52 }

/**
 * Torso center of the painted fish, measured on the shared sprite layout.
 * Tail root sits near x=0.28; the gill line sits just behind the eye near x=0.78.
 * The midpoint, and the body midline, are the letter anchor.
 */
export const FISH_TORSO = { x: 0.548, y: 0.506 }

/** Shift so the ink, not the em box, sits on the torso. Descenders sit low; tall letters sit high. */
export function fishGlyphNudge(glyph: string, size: number): number {
  if (glyph.length !== 1) return 0
  const ch = glyph.toLowerCase()
  if ('gjpqy'.includes(ch)) return -size * 0.16
  if ('aceimnorsuvwxz'.includes(ch)) return -size * 0.07
  if ('bdfhklt'.includes(ch)) return size * 0.03
  if (glyph !== ch) return size * 0.02
  return 0
}

/** Letter anchor on the torso, flipped with the fish and kept upright. */
export function fishLetterPoint(
  x: number,
  y: number,
  r: number,
  face: number,
  spriteW: number,
  spriteH: number,
  glyph: string,
  wag = 0,
): { x: number; y: number; size: number } {
  const dw = r * 2.55
  const dh = spriteW > 0 ? dw * (spriteH / spriteW) : r * 1.63
  const dir = face < 0 ? -1 : 1
  const localX = dir * (FISH_TORSO.x - FISH_DRAW_ORIGIN.x) * dw
  const localY = (FISH_TORSO.y - FISH_DRAW_ORIGIN.y) * dh
  const ang = Math.sin(wag * 0.35) * 0.05
  const size = glyph.length > 3 ? r * 0.34 : glyph.length > 1 ? r * 0.46 : r * 0.72
  return {
    x: x + localX * Math.cos(ang) - localY * Math.sin(ang),
    y: y + localX * Math.sin(ang) + localY * Math.cos(ang) + fishGlyphNudge(glyph, size),
    size,
  }
}
