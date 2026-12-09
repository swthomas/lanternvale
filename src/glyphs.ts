/** Capital I is drawn with serifs so it does not look like a lowercase L. */
export function drawGlyph(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  ink?: { fill: string; stroke: string; strokeWidth: number; shadow?: boolean },
): void {
  g.font = `800 ${Math.round(size)}px Palatino, "Palatino Linotype", "Iowan Old Style", "Times New Roman", serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineJoin = 'round'
  if (ink?.shadow) {
    g.save()
    g.shadowColor = 'rgba(28, 14, 6, 0.72)'
    g.shadowBlur = Math.max(3, size * 0.14)
    g.shadowOffsetY = Math.max(1, size * 0.05)
  }
  if (ink) {
    g.lineWidth = ink.strokeWidth
    g.strokeStyle = ink.stroke
    g.strokeText(text, x, y)
    g.fillStyle = ink.fill
  }
  g.fillText(text, x, y)
  if (text === 'I') {
    const bar = Math.max(2, size * 0.08)
    const width = size * 0.42
    const bars: [number, number][] = [
      [y - size * 0.46, bar],
      [y + size * 0.36, bar],
    ]
    for (const [by, bh] of bars) {
      if (ink) {
        g.strokeStyle = ink.stroke
        g.lineWidth = ink.strokeWidth
        g.strokeRect(x - width / 2, by, width, bh)
        g.fillStyle = ink.fill
      }
      g.fillRect(x - width / 2, by, width, bh)
    }
  }
  if (ink?.shadow) g.restore()
}
