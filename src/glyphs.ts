/** Capital I is drawn with serifs so it does not look like a lowercase L. */
export function drawGlyph(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
): void {
  g.font = `800 ${Math.round(size)}px Palatino, "Palatino Linotype", "Iowan Old Style", "Times New Roman", serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, x, y)
  if (text === 'I') {
    const bar = Math.max(2, size * 0.08)
    const width = size * 0.42
    g.fillRect(x - width / 2, y - size * 0.46, width, bar)
    g.fillRect(x - width / 2, y + size * 0.36, width, bar)
  }
}
