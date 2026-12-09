/** Storybook stamps. Drawn once, then blitted. No pixel-art sheets. */

export type StoryWho = 'boy' | 'girl'
export type StoryFacing = 'down' | 'left' | 'right' | 'up'
export type StoryTheme = 'village' | 'grove'

export type StoryArt = {
  tile: number
  theme: StoryTheme
  grass: HTMLCanvasElement
  grassB: HTMLCanvasElement
  path: HTMLCanvasElement
  stone: HTMLCanvasElement
  water: HTMLCanvasElement
  flower: HTMLCanvasElement
  rock: HTMLCanvasElement
  reed: HTMLCanvasElement
  fence: HTMLCanvasElement
  bush: HTMLCanvasElement
  pine: HTMLCanvasElement
  autumn: HTMLCanvasElement
  houseRed: HTMLCanvasElement
  houseBlue: HTMLCanvasElement
  coin: HTMLCanvasElement
  sign: HTMLCanvasElement
  post: HTMLCanvasElement
  lumi: HTMLCanvasElement
  critter: HTMLCanvasElement
  palm: HTMLCanvasElement
  leaf: HTMLCanvasElement
  lighthouse: HTMLCanvasElement
  treehouse: HTMLCanvasElement
  boat: HTMLCanvasElement
  dock: HTMLCanvasElement
  falls: HTMLCanvasElement
  gazebo: HTMLCanvasElement
  coconut: HTMLCanvasElement
  coconutOpen: HTMLCanvasElement
  shell: HTMLCanvasElement
  shellOpen: HTMLCanvasElement
  /** [column down,left,right,up][walk frame] */
  hero: Record<StoryWho, HTMLCanvasElement[][]>
}

const FACE: StoryFacing[] = ['down', 'left', 'right', 'up']

function makeCanvas(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(2, Math.round(w))
  canvas.height = Math.max(2, Math.round(h))
  const g = canvas.getContext('2d')
  if (!g) return canvas
  g.imageSmoothingEnabled = true
  draw(g, canvas.width, canvas.height)
  return canvas
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2))
  g.beginPath()
  g.moveTo(x + radius, y)
  g.arcTo(x + w, y, x + w, y + h, radius)
  g.arcTo(x + w, y + h, x, y + h, radius)
  g.arcTo(x, y + h, x, y, radius)
  g.arcTo(x, y, x + w, y, radius)
  g.closePath()
}

export function groundKind(index: number): 'stone' | 'path' | 'grass' | 'grassB' {
  if (index === 43) return 'stone'
  if (index >= 39 && index <= 42) return 'path'
  if (index === 1) return 'grassB'
  return 'grass'
}

/** Fade the rim so neighbouring tiles melt together instead of showing a grid. */
function featherEdges(g: CanvasRenderingContext2D, w: number, h: number): void {
  const edge = Math.max(2, Math.round(Math.min(w, h) * 0.14))
  const img = g.getImageData(0, 0, w, h)
  const d = img.data
  for (let y = 0; y < h; y++) {
    const dy = Math.min(y + 0.5, h - (y + 0.5))
    for (let x = 0; x < w; x++) {
      const dx = Math.min(x + 0.5, w - (x + 0.5))
      const t = Math.min(dx, dy) / edge
      if (t >= 1) continue
      const f = t <= 0 ? 0 : t * t * (3 - 2 * t)
      const i = (y * w + x) * 4 + 3
      d[i] = Math.round(d[i] * f)
    }
  }
  g.putImageData(img, 0, 0)
}

function paintGround(g: CanvasRenderingContext2D, w: number, h: number, a: string, b: string, speck: string): void {
  const fill = g.createLinearGradient(0, 0, w, h)
  fill.addColorStop(0, a)
  fill.addColorStop(1, b)
  g.fillStyle = fill
  g.fillRect(0, 0, w, h)
  g.fillStyle = speck
  g.beginPath()
  g.ellipse(w * 0.3, h * 0.62, w * 0.08, h * 0.05, 0, 0, Math.PI * 2)
  g.ellipse(w * 0.72, h * 0.28, w * 0.06, h * 0.04, 0.4, 0, Math.PI * 2)
  g.fill()
  featherEdges(g, w, h)
}

function paintHero(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  who: StoryWho,
  facing: StoryFacing,
  frame: number,
): void {
  const skin = '#f3c7a5'
  const hair = who === 'girl' ? '#4a3428' : '#6b4328'
  const cloth = who === 'girl' ? '#e07a8a' : '#4f8fd0'
  const leg = frame % 2 === 0 ? 0 : frame === 1 ? -1 : 1
  const cx = w / 2
  g.fillStyle = 'rgba(70, 50, 30, 0.18)'
  g.beginPath()
  g.ellipse(cx, h * 0.9, w * 0.28, h * 0.06, 0, 0, Math.PI * 2)
  g.fill()
  const foot = h * 0.86
  g.fillStyle = '#6b4a32'
  g.beginPath()
  g.ellipse(cx - w * 0.12 + leg * w * 0.06, foot, w * 0.1, h * 0.045, 0, 0, Math.PI * 2)
  g.ellipse(cx + w * 0.12 - leg * w * 0.06, foot, w * 0.1, h * 0.045, 0, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = cloth
  roundRect(g, cx - w * 0.22, h * 0.46, w * 0.44, h * 0.36, w * 0.16)
  g.fill()
  g.fillStyle = skin
  g.beginPath()
  g.arc(cx, h * 0.34, w * 0.24, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = hair
  if (facing === 'up') {
    g.beginPath()
    g.arc(cx, h * 0.32, w * 0.26, Math.PI, 0)
    g.fill()
    g.fillRect(cx - w * 0.26, h * 0.3, w * 0.52, h * 0.1)
  } else if (who === 'girl') {
    g.beginPath()
    g.arc(cx, h * 0.28, w * 0.26, Math.PI * 1.05, Math.PI * 1.95)
    g.fill()
    g.fillStyle = '#e07070'
    g.beginPath()
    g.arc(cx + w * 0.18, h * 0.2, w * 0.07, 0, Math.PI * 2)
    g.fill()
  } else {
    g.beginPath()
    g.arc(cx, h * 0.26, w * 0.24, Math.PI, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = '#6b3f22'
  g.beginPath()
  g.ellipse(cx, h * 0.18, w * 0.2, h * 0.09, 0, Math.PI, 0)
  g.fill()
  g.fillStyle = '#8a5a32'
  g.beginPath()
  g.ellipse(cx, h * 0.2, w * 0.34, h * 0.045, 0, 0, Math.PI * 2)
  g.fill()
  if (facing !== 'up') {
    const look = facing === 'left' ? -0.06 : facing === 'right' ? 0.06 : 0
    g.fillStyle = '#24312b'
    g.beginPath()
    g.arc(cx - w * 0.08 + w * look, h * 0.33, w * 0.035, 0, Math.PI * 2)
    g.arc(cx + w * 0.08 + w * look, h * 0.33, w * 0.035, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = '#c47b6a'
    g.lineWidth = Math.max(1, w * 0.03)
    g.beginPath()
    g.arc(cx + w * look, h * 0.4, w * 0.06, 0.15, Math.PI - 0.15)
    g.stroke()
  }
}

function paintHouse(g: CanvasRenderingContext2D, w: number, h: number, roof: string, wall: string): void {
  g.fillStyle = '#8a6244'
  g.fillRect(w * 0.28, h * 0.62, w * 0.06, h * 0.28)
  g.fillRect(w * 0.66, h * 0.62, w * 0.06, h * 0.28)
  g.fillStyle = wall
  roundRect(g, w * 0.16, h * 0.4, w * 0.68, h * 0.28, w * 0.08)
  g.fill()
  g.fillStyle = roof
  g.beginPath()
  g.ellipse(w * 0.5, h * 0.4, w * 0.46, h * 0.2, 0, Math.PI, 0)
  g.fill()
  g.fillStyle = '#f4e2b0'
  g.fillStyle = '#f4e2b0'
  roundRect(g, w * 0.42, h * 0.58, w * 0.16, h * 0.26, w * 0.04)
  g.fill()
  g.fillStyle = '#b9ddf2'
  g.fillRect(w * 0.26, h * 0.52, w * 0.12, h * 0.12)
  g.fillRect(w * 0.62, h * 0.52, w * 0.12, h * 0.12)
}

export function buildStory(tile: number, theme: StoryTheme = 'village'): StoryArt {
  const t = Math.max(16, Math.round(tile))
  const grassA = theme === 'grove' ? '#6eaf62' : '#7dbe6a'
  const grassB = theme === 'grove' ? '#8fc56a' : '#8ec97a'
  const pathA = theme === 'grove' ? '#e7c48a' : '#e4c49a'
  const hero: StoryArt['hero'] = { boy: [], girl: [] }
  for (const who of ['boy', 'girl'] as const) {
    hero[who] = FACE.map((facing) =>
      [0, 1, 2, 3].map((frame) =>
        makeCanvas(t, t * 1.45, (g, w, h) => paintHero(g, w, h, who, facing, frame)),
      ),
    )
  }
  return {
    tile: t,
    theme,
    grass: makeCanvas(t, t, (g, w, h) => paintGround(g, w, h, grassA, grassB, 'rgba(255,255,255,0.18)')),
    grassB: makeCanvas(t, t, (g, w, h) => paintGround(g, w, h, grassB, grassA, 'rgba(90,140,60,0.25)')),
    path: makeCanvas(t, t, (g, w, h) => paintGround(g, w, h, pathA, '#d7b07a', 'rgba(255,255,255,0.25)')),
    stone: makeCanvas(t, t, (g, w, h) => paintGround(g, w, h, '#d9d3c8', '#c4beb2', 'rgba(255,255,255,0.35)')),
    water: makeCanvas(t, t, (g, w, h) => {
      const fill = g.createLinearGradient(0, 0, 0, h)
      fill.addColorStop(0, '#8fd4ee')
      fill.addColorStop(1, '#4aa3d4')
      g.fillStyle = fill
      g.fillRect(0, 0, w, h)
      g.strokeStyle = 'rgba(255,255,255,0.65)'
      g.lineWidth = Math.max(2, t * 0.06)
      g.beginPath()
      g.moveTo(w * 0.15, h * 0.4)
      g.quadraticCurveTo(w * 0.45, h * 0.28, w * 0.8, h * 0.42)
      g.stroke()
      featherEdges(g, w, h)
    }),
    flower: makeCanvas(t * 1.45, t, (g, w, h) => {
      const bloom = (dx: number, dy: number, color: string, r: number) => {
        g.fillStyle = '#5e9a48'
        g.fillRect(w * dx - w * 0.015, h * (dy + 0.08), w * 0.03, h * 0.28)
        for (const [ox, oy, petal] of [
          [0, -0.08, color],
          [-0.08, 0.02, '#f4a0b0'],
          [0.08, 0.02, '#f2d06a'],
          [0, 0.06, '#fff6d8'],
        ] as const) {
          g.fillStyle = petal
          g.beginPath()
          g.arc(w * (dx + ox), h * (dy + oy), w * r, 0, Math.PI * 2)
          g.fill()
        }
      }
      bloom(0.28, 0.42, '#f2b6c4', 0.07)
      bloom(0.55, 0.3, '#f2d06a', 0.08)
      bloom(0.78, 0.48, '#f7c1d0', 0.065)
    }),
    rock: makeCanvas(t, t, (g, w, h) => {
      g.fillStyle = '#b7b1a6'
      g.beginPath()
      g.ellipse(w * 0.46, h * 0.6, w * 0.28, h * 0.18, -0.2, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#9a948a'
      g.beginPath()
      g.ellipse(w * 0.68, h * 0.66, w * 0.16, h * 0.11, 0.4, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#d5d0c6'
      g.beginPath()
      g.ellipse(w * 0.4, h * 0.52, w * 0.1, h * 0.06, 0, 0, Math.PI * 2)
      g.fill()
    }),
    reed: makeCanvas(t * 0.7, t * 1.15, (g, w, h) => {
      g.strokeStyle = '#2f7a45'
      g.lineWidth = Math.max(2, t * 0.055)
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(w * 0.35, h * 0.96)
      g.quadraticCurveTo(w * 0.15, h * 0.45, w * 0.42, h * 0.06)
      g.moveTo(w * 0.55, h * 0.96)
      g.quadraticCurveTo(w * 0.78, h * 0.5, w * 0.52, h * 0.14)
      g.moveTo(w * 0.48, h * 0.96)
      g.quadraticCurveTo(w * 0.4, h * 0.4, w * 0.62, h * 0.2)
      g.stroke()
      g.fillStyle = '#6aaa58'
      g.beginPath()
      g.ellipse(w * 0.42, h * 0.1, w * 0.12, h * 0.05, -0.6, 0, Math.PI * 2)
      g.ellipse(w * 0.64, h * 0.22, w * 0.12, h * 0.05, 0.5, 0, Math.PI * 2)
      g.fill()
    }),
    fence: makeCanvas(t, t, (g, w, h) => {
      g.strokeStyle = '#c4a574'
      g.lineWidth = Math.max(3, t * 0.1)
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(w * 0.15, h * 0.35)
      g.lineTo(w * 0.85, h * 0.35)
      g.moveTo(w * 0.15, h * 0.62)
      g.lineTo(w * 0.85, h * 0.62)
      g.stroke()
      g.strokeStyle = '#a88455'
      g.beginPath()
      g.moveTo(w * 0.28, h * 0.2)
      g.lineTo(w * 0.28, h * 0.82)
      g.moveTo(w * 0.72, h * 0.2)
      g.lineTo(w * 0.72, h * 0.82)
      g.stroke()
    }),
    bush: makeCanvas(t, t * 0.8, (g, w, h) => {
      g.fillStyle = '#3f8f45'
      g.beginPath()
      g.arc(w * 0.35, h * 0.6, w * 0.28, 0, Math.PI * 2)
      g.arc(w * 0.62, h * 0.55, w * 0.3, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#67b85a'
      g.beginPath()
      g.arc(w * 0.48, h * 0.42, w * 0.22, 0, Math.PI * 2)
      g.fill()
    }),
    pine: makeCanvas(t * 1.3, t * 2.1, (g, w, h) => {
      g.fillStyle = '#6b4a32'
      roundRect(g, w * 0.42, h * 0.62, w * 0.16, h * 0.28, 4)
      g.fill()
      g.fillStyle = '#2f7a45'
      g.beginPath()
      g.moveTo(w * 0.5, h * 0.05)
      g.lineTo(w * 0.92, h * 0.48)
      g.lineTo(w * 0.08, h * 0.48)
      g.fill()
      g.fillStyle = '#3e9454'
      g.beginPath()
      g.moveTo(w * 0.5, h * 0.22)
      g.lineTo(w * 0.98, h * 0.72)
      g.lineTo(w * 0.02, h * 0.72)
      g.fill()
    }),
    autumn: makeCanvas(t * 1.4, t * 1.8, (g, w, h) => {
      g.fillStyle = '#6b4a32'
      roundRect(g, w * 0.44, h * 0.55, w * 0.12, h * 0.35, 4)
      g.fill()
      g.fillStyle = '#e08a3c'
      g.beginPath()
      g.arc(w * 0.5, h * 0.38, w * 0.34, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#f2c14e'
      g.beginPath()
      g.arc(w * 0.32, h * 0.42, w * 0.16, 0, Math.PI * 2)
      g.arc(w * 0.66, h * 0.34, w * 0.14, 0, Math.PI * 2)
      g.fill()
    }),
    houseRed: makeCanvas(t * 3, t * 3.1, (g, w, h) => paintHouse(g, w, h, '#e2c27a', '#f7f1e4')),
    houseBlue: makeCanvas(t * 3, t * 3.1, (g, w, h) => paintHouse(g, w, h, '#c9a86a', '#fff8ea')),
    coin: makeCanvas(t * 0.7, t * 0.7, (g, w, h) => {
      const fill = g.createRadialGradient(w * 0.35, h * 0.35, 2, w * 0.5, h * 0.5, w * 0.5)
      fill.addColorStop(0, '#fff1a8')
      fill.addColorStop(1, '#e0a020')
      g.fillStyle = fill
      g.beginPath()
      g.arc(w / 2, h / 2, w * 0.42, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = '#b47b12'
      g.lineWidth = Math.max(2, w * 0.06)
      g.stroke()
    }),
    sign: makeCanvas(t, t * 1.2, (g, w, h) => {
      g.fillStyle = '#8a6244'
      roundRect(g, w * 0.42, h * 0.42, w * 0.16, h * 0.48, 3)
      g.fill()
      g.fillStyle = '#f6e7c1'
      roundRect(g, w * 0.12, h * 0.12, w * 0.76, h * 0.38, w * 0.08)
      g.fill()
      g.strokeStyle = '#c4a574'
      g.stroke()
    }),
    post: makeCanvas(t, t * 1.4, (g, w, h) => {
      g.fillStyle = '#8a6244'
      roundRect(g, w * 0.42, h * 0.35, w * 0.16, h * 0.55, 3)
      g.fill()
      g.fillStyle = '#f6c453'
      g.beginPath()
      g.arc(w / 2, h * 0.28, w * 0.22, 0, Math.PI * 2)
      g.fill()
    }),
    lumi: makeCanvas(t, t, (g, w, h) => {
      const glow = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w * 0.48)
      glow.addColorStop(0, 'rgba(255, 246, 194, 0.95)')
      glow.addColorStop(0.45, 'rgba(255, 214, 90, 0.45)')
      glow.addColorStop(1, 'rgba(255, 214, 90, 0)')
      g.fillStyle = glow
      g.fillRect(0, 0, w, h)
    }),
    critter: makeCanvas(t * 0.7, t * 0.55, (g, w, h) => {
      g.fillStyle = '#f7f1e6'
      g.beginPath()
      g.ellipse(w * 0.5, h * 0.62, w * 0.32, h * 0.28, 0, 0, Math.PI * 2)
      g.fill()
      g.beginPath()
      g.arc(w * 0.68, h * 0.38, w * 0.16, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#e7c56a'
      g.beginPath()
      g.ellipse(w * 0.6, h * 0.18, w * 0.06, h * 0.12, -0.4, 0, Math.PI * 2)
      g.ellipse(w * 0.76, h * 0.18, w * 0.06, h * 0.12, 0.4, 0, Math.PI * 2)
      g.fill()
    }),
    palm: makeCanvas(t * 1.6, t * 2.4, (g, w, h) => {
      g.fillStyle = 'rgba(70,50,30,0.2)'
      g.beginPath()
      g.ellipse(w * 0.48, h * 0.94, w * 0.22, h * 0.04, 0, 0, Math.PI * 2)
      g.fill()
      const trunk = g.createLinearGradient(w * 0.3, 0, w * 0.7, 0)
      trunk.addColorStop(0, '#6b4328')
      trunk.addColorStop(0.5, '#c48a52')
      trunk.addColorStop(1, '#6b4328')
      g.strokeStyle = trunk
      g.lineWidth = Math.max(4, t * 0.1)
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(w * 0.42, h * 0.92)
      g.quadraticCurveTo(w * 0.18, h * 0.55, w * 0.52, h * 0.32)
      g.stroke()
      g.strokeStyle = 'rgba(90,50,20,0.45)'
      g.lineWidth = Math.max(1, t * 0.025)
      for (let i = 0; i < 6; i++) {
        const t0 = i / 6
        const x = w * (0.42 * (1 - t0) + 0.18 * t0 * 0.5 + 0.52 * t0)
        const y = h * (0.92 - t0 * 0.55)
        g.beginPath()
        g.moveTo(x - w * 0.04, y)
        g.lineTo(x + w * 0.05, y + h * 0.02)
        g.stroke()
      }
      const frond = (x: number, y: number, rot: number, color: string) => {
        g.save()
        g.translate(x, y)
        g.rotate(rot)
        g.fillStyle = color
        g.beginPath()
        g.moveTo(0, 0)
        g.quadraticCurveTo(w * 0.16, -h * 0.05, w * 0.32, h * 0.02)
        g.quadraticCurveTo(w * 0.16, h * 0.04, 0, 0)
        g.fill()
        g.restore()
      }
      const crownX = w * 0.52
      const crownY = h * 0.3
      frond(crownX, crownY, -1.1, '#1f6b38')
      frond(crownX, crownY, -0.4, '#3e9454')
      frond(crownX, crownY, 0.35, '#67b85a')
      frond(crownX, crownY, 1.05, '#2f7a45')
      frond(crownX, crownY, 1.8, '#1f6b38')
      g.fillStyle = '#6b4328'
      g.beginPath()
      g.arc(crownX - w * 0.06, crownY + h * 0.04, w * 0.045, 0, Math.PI * 2)
      g.arc(crownX + w * 0.05, crownY + h * 0.05, w * 0.04, 0, Math.PI * 2)
      g.fill()
    }),
    leaf: makeCanvas(t * 1.6, t * 1.9, (g, w, h) => {
      g.fillStyle = 'rgba(70,50,30,0.18)'
      g.beginPath()
      g.ellipse(w * 0.5, h * 0.9, w * 0.28, h * 0.05, 0, 0, Math.PI * 2)
      g.fill()
      const trunk = g.createLinearGradient(0, h * 0.5, 0, h)
      trunk.addColorStop(0, '#a56b3c')
      trunk.addColorStop(1, '#6b4328')
      g.fillStyle = trunk
      roundRect(g, w * 0.44, h * 0.55, w * 0.12, h * 0.32, w * 0.04)
      g.fill()
      const canopy = g.createRadialGradient(w * 0.42, h * 0.32, w * 0.05, w * 0.5, h * 0.4, w * 0.4)
      canopy.addColorStop(0, '#8fd18a')
      canopy.addColorStop(0.55, '#3e9454')
      canopy.addColorStop(1, '#1f6b38')
      g.fillStyle = canopy
      g.beginPath()
      g.moveTo(w * 0.5, h * 0.08)
      g.bezierCurveTo(w * 0.95, h * 0.12, w * 0.98, h * 0.55, w * 0.62, h * 0.62)
      g.bezierCurveTo(w * 0.55, h * 0.78, w * 0.2, h * 0.7, w * 0.08, h * 0.4)
      g.bezierCurveTo(w * 0.02, h * 0.12, w * 0.28, h * 0.02, w * 0.5, h * 0.08)
      g.fill()
    }),
    lighthouse: makeCanvas(t * 1.8, t * 2.8, (g, w, h) => {
      g.fillStyle = 'rgba(70,50,30,0.2)'
      g.beginPath()
      g.ellipse(w * 0.5, h * 0.92, w * 0.36, h * 0.04, 0, 0, Math.PI * 2)
      g.fill()
      const stone = g.createLinearGradient(0, 0, w, 0)
      stone.addColorStop(0, '#b7b1a6')
      stone.addColorStop(0.5, '#f4f1ea')
      stone.addColorStop(1, '#9a948a')
      g.fillStyle = stone
      g.beginPath()
      g.moveTo(w * 0.28, h * 0.86)
      g.lineTo(w * 0.36, h * 0.28)
      g.lineTo(w * 0.64, h * 0.28)
      g.lineTo(w * 0.72, h * 0.86)
      g.fill()
      for (let i = 0; i < 6; i++) {
        g.fillStyle = i % 2 === 0 ? '#f7f4ee' : '#d6453d'
        g.fillRect(w * 0.34, h * (0.32 + i * 0.08), w * 0.32, h * 0.08)
      }
      g.fillStyle = '#8a6244'
      g.fillRect(w * 0.3, h * 0.24, w * 0.4, h * 0.06)
      g.fillStyle = '#f6e27a'
      g.beginPath()
      g.arc(w * 0.5, h * 0.18, w * 0.1, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = '#5c4030'
      g.lineWidth = Math.max(1.5, t * 0.03)
      g.strokeRect(w * 0.38, h * 0.1, w * 0.24, h * 0.12)
      g.fillStyle = '#d6453d'
      g.beginPath()
      g.moveTo(w * 0.28, h * 0.1)
      g.lineTo(w * 0.5, h * 0.02)
      g.lineTo(w * 0.72, h * 0.1)
      g.fill()
    }),
    treehouse: makeCanvas(t * 2.4, t * 4.1, (g, w, h) => {
      g.fillStyle = 'rgba(50,40,20,0.22)'
      g.beginPath()
      g.ellipse(w * 0.48, h * 0.94, w * 0.22, h * 0.03, 0, 0, Math.PI * 2)
      g.fill()
      const bark = g.createLinearGradient(w * 0.3, 0, w * 0.7, 0)
      bark.addColorStop(0, '#5c3a24')
      bark.addColorStop(0.45, '#c48a52')
      bark.addColorStop(1, '#5c3a24')
      g.fillStyle = bark
      roundRect(g, w * 0.4, h * 0.48, w * 0.2, h * 0.46, w * 0.06)
      g.fill()
      const canopy = g.createRadialGradient(w * 0.42, h * 0.28, w * 0.04, w * 0.5, h * 0.32, w * 0.48)
      canopy.addColorStop(0, '#b6e29a')
      canopy.addColorStop(0.55, '#3e9454')
      canopy.addColorStop(1, '#1a5c32')
      g.fillStyle = canopy
      g.beginPath()
      g.arc(w * 0.5, h * 0.3, w * 0.42, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#e7c98a'
      g.beginPath()
      g.moveTo(w * 0.18, h * 0.34)
      g.quadraticCurveTo(w * 0.5, h * 0.12, w * 0.82, h * 0.34)
      g.lineTo(w * 0.74, h * 0.38)
      g.lineTo(w * 0.26, h * 0.38)
      g.fill()
      g.fillStyle = '#d7b07a'
      roundRect(g, w * 0.28, h * 0.34, w * 0.44, h * 0.14, 4)
      g.fill()
      g.fillStyle = '#8a6244'
      g.fillRect(w * 0.44, h * 0.4, w * 0.12, h * 0.08)
      g.strokeStyle = '#5c4030'
      g.lineWidth = Math.max(2, t * 0.035)
      g.beginPath()
      g.moveTo(w * 0.7, h * 0.46)
      g.lineTo(w * 0.78, h * 0.9)
      for (let i = 0; i < 5; i++) {
        const y = h * (0.52 + i * 0.07)
        g.moveTo(w * 0.68, y)
        g.lineTo(w * 0.8, y + h * 0.04)
      }
      g.stroke()
    }),
    boat: makeCanvas(t * 1.6, t * 1.5, (g, w, h) => {
      g.fillStyle = '#c4a06a'
      g.beginPath()
      g.moveTo(w * 0.12, h * 0.62)
      g.quadraticCurveTo(w * 0.5, h * 0.95, w * 0.88, h * 0.62)
      g.lineTo(w * 0.75, h * 0.62)
      g.lineTo(w * 0.25, h * 0.62)
      g.fill()
      g.strokeStyle = '#8a6244'
      g.lineWidth = Math.max(2, t * 0.04)
      g.beginPath()
      g.moveTo(w * 0.5, h * 0.62)
      g.lineTo(w * 0.5, h * 0.16)
      g.stroke()
      g.fillStyle = '#fffaf0'
      g.beginPath()
      g.moveTo(w * 0.52, h * 0.2)
      g.lineTo(w * 0.86, h * 0.48)
      g.lineTo(w * 0.52, h * 0.55)
      g.fill()
    }),
    dock: makeCanvas(t * 1.8, t * 0.7, (g, w, h) => {
      g.fillStyle = '#c4a06a'
      for (let i = 0; i < 4; i++) g.fillRect(w * (0.08 + i * 0.22), h * 0.2, w * 0.16, h * 0.55)
      g.fillStyle = '#8a6244'
      g.fillRect(0, h * 0.15, w, h * 0.12)
      g.fillRect(0, h * 0.7, w, h * 0.1)
    }),
    falls: makeCanvas(t * 2.2, t * 2.4, (g, w, h) => {
      const blob = (x: number, y: number, rx: number, ry: number, color: string) => {
        g.fillStyle = color
        g.beginPath()
        g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
        g.fill()
        g.strokeStyle = 'rgba(70, 64, 58, 0.45)'
        g.lineWidth = Math.max(1.5, t * 0.03)
        g.stroke()
      }
      blob(w * 0.18, h * 0.78, w * 0.16, h * 0.12, '#8a847c')
      blob(w * 0.84, h * 0.74, w * 0.16, h * 0.13, '#6a645e')
      blob(w * 0.5, h * 0.58, w * 0.18, h * 0.12, '#c4beb4')
      blob(w * 0.28, h * 0.36, w * 0.15, h * 0.1, '#d9d4ca')
      blob(w * 0.72, h * 0.32, w * 0.14, h * 0.1, '#9c968c')
      g.fillStyle = '#6aaa58'
      blob(w * 0.3, h * 0.62, w * 0.08, h * 0.04, '#6aaa58')
      blob(w * 0.68, h * 0.56, w * 0.07, h * 0.035, '#3e9454')
      const water = g.createLinearGradient(0, h * 0.22, 0, h * 0.92)
      water.addColorStop(0, 'rgba(255,255,255,0.95)')
      water.addColorStop(0.35, 'rgba(186, 230, 255, 0.9)')
      water.addColorStop(1, 'rgba(120, 200, 235, 0.35)')
      g.fillStyle = water
      g.beginPath()
      g.moveTo(w * 0.38, h * 0.2)
      g.quadraticCurveTo(w * 0.42, h * 0.55, w * 0.36, h * 0.88)
      g.lineTo(w * 0.64, h * 0.9)
      g.quadraticCurveTo(w * 0.62, h * 0.5, w * 0.6, h * 0.18)
      g.fill()
      g.strokeStyle = 'rgba(255,255,255,0.85)'
      g.lineWidth = Math.max(2, t * 0.04)
      g.beginPath()
      g.moveTo(w * 0.48, h * 0.26)
      g.quadraticCurveTo(w * 0.5, h * 0.55, w * 0.47, h * 0.84)
      g.stroke()
      g.fillStyle = 'rgba(255,255,255,0.7)'
      g.beginPath()
      g.ellipse(w * 0.5, h * 0.9, w * 0.22, h * 0.055, 0, 0, Math.PI * 2)
      g.fill()
    }),
    gazebo: makeCanvas(t * 1.5, t * 1.4, (g, w, h) => {
      g.fillStyle = '#e2c27a'
      g.beginPath()
      g.moveTo(w * 0.08, h * 0.45)
      g.lineTo(w * 0.5, h * 0.12)
      g.lineTo(w * 0.92, h * 0.45)
      g.fill()
      g.strokeStyle = '#8a6244'
      g.lineWidth = Math.max(2, t * 0.05)
      g.beginPath()
      g.moveTo(w * 0.22, h * 0.45)
      g.lineTo(w * 0.22, h * 0.9)
      g.moveTo(w * 0.78, h * 0.45)
      g.lineTo(w * 0.78, h * 0.9)
      g.stroke()
    }),
    coconut: makeCanvas(t * 1.45, t * 1.35, (g, w, h) => {
      g.fillStyle = 'rgba(70,40,20,0.22)'
      g.beginPath()
      g.ellipse(w * 0.52, h * 0.78, w * 0.32, h * 0.08, 0, 0, Math.PI * 2)
      g.fill()
      const husk = g.createRadialGradient(w * 0.4, h * 0.38, w * 0.04, w * 0.5, h * 0.5, w * 0.42)
      husk.addColorStop(0, '#c4844a')
      husk.addColorStop(0.45, '#8a4e28')
      husk.addColorStop(1, '#4a2814')
      g.fillStyle = husk
      g.beginPath()
      g.ellipse(w * 0.5, h * 0.5, w * 0.38, h * 0.32, -0.2, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = 'rgba(60,30,12,0.45)'
      g.lineWidth = Math.max(1, t * 0.02)
      for (let i = 0; i < 7; i++) {
        g.beginPath()
        g.ellipse(w * 0.5, h * 0.5, w * (0.12 + i * 0.035), h * (0.1 + i * 0.03), -0.4 + i * 0.05, 0.2, 1.4)
        g.stroke()
      }
      g.fillStyle = '#3a2416'
      g.beginPath()
      g.arc(w * 0.42, h * 0.34, w * 0.035, 0, Math.PI * 2)
      g.arc(w * 0.5, h * 0.3, w * 0.03, 0, Math.PI * 2)
      g.arc(w * 0.57, h * 0.35, w * 0.028, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = 'rgba(255,255,255,0.35)'
      g.beginPath()
      g.ellipse(w * 0.38, h * 0.4, w * 0.08, h * 0.04, -0.6, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#fff6d8'
      g.beginPath()
      g.ellipse(w * 0.5, h * 0.56, w * 0.2, h * 0.16, 0, 0, Math.PI * 2)
      g.fill()
    }),
    coconutOpen: makeCanvas(t * 1.2, t * 1.05, (g, w, h) => {
      g.fillStyle = '#6b3f22'
      g.beginPath()
      g.ellipse(w * 0.38, h * 0.58, w * 0.28, h * 0.24, -0.4, 0, Math.PI * 2)
      g.ellipse(w * 0.64, h * 0.56, w * 0.26, h * 0.22, 0.5, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#fff6d8'
      g.beginPath()
      g.ellipse(w * 0.4, h * 0.56, w * 0.12, h * 0.1, -0.4, 0, Math.PI * 2)
      g.ellipse(w * 0.62, h * 0.54, w * 0.11, h * 0.09, 0.5, 0, Math.PI * 2)
      g.fill()
    }),
    shell: makeCanvas(t * 1.4, t * 1.25, (g, w, h) => {
      g.fillStyle = 'rgba(80,50,30,0.18)'
      g.beginPath()
      g.ellipse(w * 0.5, h * 0.82, w * 0.28, h * 0.06, 0, 0, Math.PI * 2)
      g.fill()
      const fan = g.createRadialGradient(w * 0.5, h * 0.75, w * 0.04, w * 0.5, h * 0.55, w * 0.48)
      fan.addColorStop(0, '#fff1df')
      fan.addColorStop(0.45, '#f3c3a4')
      fan.addColorStop(1, '#d4896a')
      g.fillStyle = fan
      g.beginPath()
      g.moveTo(w * 0.5, h * 0.82)
      g.bezierCurveTo(w * 0.02, h * 0.55, w * 0.12, h * 0.12, w * 0.5, h * 0.08)
      g.bezierCurveTo(w * 0.88, h * 0.12, w * 0.98, h * 0.55, w * 0.5, h * 0.82)
      g.fill()
      g.strokeStyle = 'rgba(150,70,50,0.55)'
      g.lineWidth = Math.max(1, t * 0.02)
      for (let i = -3; i <= 3; i++) {
        g.beginPath()
        g.moveTo(w * 0.5, h * 0.8)
        g.quadraticCurveTo(w * (0.5 + i * 0.08), h * 0.4, w * (0.5 + i * 0.1), h * 0.16)
        g.stroke()
      }
      g.fillStyle = '#fff6d8'
      g.beginPath()
      g.ellipse(w * 0.5, h * 0.5, w * 0.16, h * 0.14, 0, 0, Math.PI * 2)
      g.fill()
    }),
    shellOpen: makeCanvas(t * 1.3, t * 1.05, (g, w, h) => {
      g.fillStyle = '#f4c9a8'
      g.beginPath()
      g.ellipse(w * 0.36, h * 0.55, w * 0.24, h * 0.2, -0.6, 0, Math.PI * 2)
      g.ellipse(w * 0.66, h * 0.52, w * 0.22, h * 0.18, 0.7, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#fff6d8'
      g.beginPath()
      g.ellipse(w * 0.36, h * 0.54, w * 0.1, h * 0.08, -0.6, 0, Math.PI * 2)
      g.fill()
    }),
    hero,
  }
}
