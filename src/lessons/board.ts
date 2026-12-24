import { drawGlyph } from '../glyphs.ts'

export type Place = 'letters' | 'numbers'

export type PickResult =
  | { type: 'ground'; x: number; z: number }
  | { type: 'place'; place: Place }
  | { type: 'choice'; index: number }
  | { type: 'none' }

type Choice = { x: number; y: number; r: number; kind: 'stone' | 'crate' | 'group'; label: string; apples: number }

/** Flat pixel lesson scenes. No WebGL. */
export class LessonBoard {
  onArrive: ((place: Place) => void) | null = null
  private readonly canvas: HTMLCanvasElement
  private readonly g: CanvasRenderingContext2D
  private choices: Choice[] = []
  private highlightIndex: number | null = null
  private mode: 'idle' | 'letters' | 'set' | 'groups' = 'idle'
  private banner = ''
  private appleCount = 0
  private width = 800
  private height = 600
  private scale = 1

  private constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const g = canvas.getContext('2d')
    if (!g) throw new Error('Could not draw the lesson')
    this.g = g
  }

  static async create(canvas: HTMLCanvasElement): Promise<LessonBoard> {
    const board = new LessonBoard(canvas)
    board.resize()
    board.draw()
    return board
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect()
    const cssH = rect.height || 600
    const cssW = rect.width || 800
    this.scale = cssH > 720 ? 720 / cssH : 1
    this.width = Math.max(2, Math.round(cssW * this.scale))
    this.height = Math.max(2, Math.round(cssH * this.scale))
    this.canvas.width = this.width
    this.canvas.height = this.height
    this.layout()
    this.draw()
  }

  showLetters(glyphs: string[]): void {
    this.mode = 'letters'
    this.banner = 'Listen and find the letter!'
    this.choices = glyphs.map((label, index) => this.slot(index, glyphs.length, 'stone', label, 0))
    this.highlightIndex = null
    this.draw()
  }

  showSet(count: number, choices: string[]): void {
    this.mode = 'set'
    this.appleCount = count
    this.banner = 'How many?'
    this.choices = choices.map((label, index) => this.slot(index, choices.length, 'crate', label, 0))
    this.highlightIndex = null
    this.draw()
  }

  showGroups(numeral: string, counts: number[]): void {
    this.mode = 'groups'
    this.banner = numeral
    this.choices = counts.map((apples, index) => this.slot(index, counts.length, 'group', '', apples))
    this.highlightIndex = null
    this.draw()
  }

  highlight(index: number | null): void {
    this.highlightIndex = index
    this.draw()
  }

  pick(clientX: number, clientY: number): PickResult {
    const point = this.toCanvas(clientX, clientY)
    if (!point) return { type: 'none' }
    let best = -1
    let bestDistance = Number.POSITIVE_INFINITY
    for (let i = 0; i < this.choices.length; i++) {
      const choice = this.choices[i]
      const distance = Math.hypot(point.x - choice.x, point.y - choice.y)
      if (distance < bestDistance) {
        best = i
        bestDistance = distance
      }
    }
    if (best >= 0 && bestDistance < Math.max(140, this.width / (this.choices.length + 1))) {
      return { type: 'choice', index: best }
    }
    return { type: 'none' }
  }

  screenPoint(kind: 'letters' | 'numbers' | 'choice', index = 0): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect()
    const local = kind === 'choice' ? this.choices[index] : { x: this.width * 0.5, y: this.height * 0.55 }
    if (!local) return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    return {
      x: rect.left + (local.x / this.width) * rect.width,
      y: rect.top + (local.y / this.height) * rect.height,
    }
  }

  stats(): { calls: number; triangles: number; pixelRatio: number; height: number } {
    return { calls: 1, triangles: 0, pixelRatio: 1, height: this.height }
  }

  leave(): void {
    this.mode = 'idle'
    this.choices = []
    this.draw()
  }

  halt(): void {}
  atActivity(): boolean {
    return this.mode !== 'idle'
  }
  prepareGreen(): void {
    this.draw()
  }
  walkTo(_x?: number, _z?: number): void {}
  walkToPlace(_place?: Place): void {}

  private slot(index: number, count: number, kind: Choice['kind'], label: string, apples: number): Choice {
    const gap = this.width / (count + 1)
    return { x: gap * (index + 1), y: this.height * 0.58, r: Math.min(78, this.width * 0.12), kind, label, apples }
  }

  private layout(): void {
    this.choices = this.choices.map((choice, index) => ({
      ...choice,
      ...this.slot(index, this.choices.length, choice.kind, choice.label, choice.apples),
    }))
  }

  private toCanvas(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this.canvas.getBoundingClientRect()
    if (rect.width < 1) return null
    return {
      x: ((clientX - rect.left) / rect.width) * this.width,
      y: ((clientY - rect.top) / rect.height) * this.height,
    }
  }

  private draw(): void {
    const g = this.g
    g.imageSmoothingEnabled = false
    g.fillStyle = '#7ec850'
    g.fillRect(0, 0, this.width, this.height)
    g.fillStyle = '#6aaa3c'
    for (let i = 0; i < 18; i++) g.fillRect((i * 97) % this.width, (i * 53) % this.height, 8, 6)
    g.fillStyle = '#24312b'
    drawGlyph(g, this.banner, this.width / 2, this.height * 0.16, Math.min(64, this.width * 0.08))
    if (this.mode === 'set') {
      for (let i = 0; i < this.appleCount; i++) {
        const col = i % 6
        const row = Math.floor(i / 6)
        this.apple(this.width * 0.5 + (col - 2.5) * 28, this.height * 0.32 + row * 28)
      }
    }
    for (let i = 0; i < this.choices.length; i++) this.drawChoice(this.choices[i], i === this.highlightIndex)
  }

  private drawChoice(choice: Choice, hot: boolean): void {
    const g = this.g
    const scale = hot ? 1.08 : 1
    g.save()
    g.translate(choice.x, choice.y)
    g.scale(scale, scale)
    if (choice.kind === 'stone') {
      g.fillStyle = hot ? '#ffe27a' : '#d9d2c5'
      g.beginPath()
      g.arc(0, 0, choice.r, 0, 7)
      g.fill()
      g.fillStyle = '#24312b'
      drawGlyph(g, choice.label, 0, 4, choice.r * 0.9)
    } else if (choice.kind === 'crate') {
      g.fillStyle = hot ? '#f6c453' : '#c47b5a'
      g.fillRect(-choice.r, -choice.r * 0.7, choice.r * 2, choice.r * 1.4)
      g.fillStyle = '#f7f1e6'
      drawGlyph(g, choice.label, 0, 4, choice.r * 0.85)
    } else {
      g.fillStyle = hot ? '#ffe27a' : '#e7d7b8'
      g.fillRect(-choice.r, -choice.r * 0.35, choice.r * 2, choice.r * 0.9)
      for (let i = 0; i < choice.apples; i++) {
        const col = i % 4
        const row = Math.floor(i / 4)
        this.apple((col - 1.5) * 22, -choice.r * 0.2 + row * 22)
      }
    }
    g.restore()
  }

  private apple(x: number, y: number): void {
    const g = this.g
    g.fillStyle = '#d64b4b'
    g.beginPath()
    g.arc(x, y, 10, 0, 7)
    g.fill()
    g.fillStyle = '#3e6b4f'
    g.fillRect(x - 1, y - 16, 3, 7)
  }
}
