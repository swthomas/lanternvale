import {
  BoxGeometry,
  BufferAttribute,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { glyphUv, makeAtlas } from './atlas'

export type Place = 'letters' | 'numbers'

export type PickResult =
  | { type: 'ground'; x: number; z: number }
  | { type: 'place'; place: Place }
  | { type: 'choice'; index: number }
  | { type: 'none' }

export type FrameStats = {
  calls: number
  triangles: number
  pixelRatio: number
  height: number
}

const EYE = 1
const WALK_SPEED = 1.2
const TURN = (45 * Math.PI) / 180
const LETTER_X = -3.5
const NUMBER_X = 3.5
const STAND_Z = 0.45
const FOCUS_Z = -1.75
const MAX_APPLES = 30

type Target = { x: number; z: number; yaw: number | null; place: Place | null }

function lambert(color: number): MeshLambertMaterial {
  return new MeshLambertMaterial({ color })
}

function yawTo(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz)
}

function approach(current: number, goal: number, maxStep: number): number {
  const delta = goal - current
  if (Math.abs(delta) <= maxStep) return goal
  return current + Math.sign(delta) * maxStep
}

function setGlyph(mesh: Mesh, glyph: string): void {
  const { u0, u1, v0, v1 } = glyphUv(glyph)
  const uv = mesh.geometry.getAttribute('uv') as BufferAttribute
  const arr = uv.array as Float32Array
  arr[0] = u0
  arr[1] = v1
  arr[2] = u1
  arr[3] = v1
  arr[4] = u0
  arr[5] = v0
  arr[6] = u1
  arr[7] = v0
  uv.needsUpdate = true
}

export class World {
  readonly renderer: WebGLRenderer
  readonly camera: PerspectiveCamera
  private readonly scene = new Scene()
  private readonly raycaster = new Raycaster()
  private readonly pointer = new Vector2()
  private readonly ground!: Mesh
  private readonly stones: Mesh[] = []
  private readonly stoneFaces: Mesh[] = []
  private readonly tiles: Mesh[] = []
  private readonly tileFaces: Mesh[] = []
  private readonly boards: Mesh[] = []
  private apples: InstancedMesh | null = null
  private readonly dummy = new Object3D()
  private readonly reduced: boolean
  private choiceMeshes: Mesh[] = []
  private choicePoints: Vector3[] = []
  private mode: 'walk' | 'letters' | 'numbers' = 'walk'
  private target: Target | null = null
  private speed = 0
  private cool: Record<Place, boolean> = { letters: false, numbers: false }
  private maxCalls = 0
  private maxTriangles = 0
  private looping = false
  private lastTime = 0
  onArrive: ((place: Place) => void) | null = null

  private constructor(canvas: HTMLCanvasElement, atlas: CanvasTexture) {
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'low-power',
      stencil: false,
    })
    this.renderer.setClearColor(new Color(0xb7d4ea), 1)
    this.renderer.setPixelRatio(1)

    this.camera = new PerspectiveCamera(58, 1, 0.08, 40)
    this.camera.rotation.order = 'YXZ'
    this.camera.position.set(0, EYE, 5.2)

    this.scene.add(new HemisphereLight(0xfff3df, 0x6d8a52, 0.95))
    const sun = new DirectionalLight(0xfff7ea, 0.55)
    sun.position.set(6, 12, 8)
    this.scene.add(sun)

    this.ground = new Mesh(new PlaneGeometry(24, 20), lambert(0x7d9a62))
    this.ground.rotation.x = -Math.PI / 2
    this.ground.position.set(0, 0, -1)
    this.scene.add(this.ground)

    const path = new Mesh(new PlaneGeometry(1.7, 8.5), lambert(0xd4b483))
    path.rotation.x = -Math.PI / 2
    path.position.set(0, 0.012, 2.2)
    this.scene.add(path)

    this.addHouse(-5.2, -5.6, 0xf3e6d0, 0xc47b5a)
    this.addHouse(0.2, -6.1, 0xf7efe2, 0xb76a4e)
    this.addHouse(5.1, -5.5, 0xe7efe4, 0xa86b45)
    this.addTree(-1.6, -4.2)
    this.addTree(2.3, -4.6)

    const cart = new Mesh(new BoxGeometry(1.5, 0.62, 0.9), lambert(0xc47b5a))
    cart.position.set(NUMBER_X, 0.38, -1.45)
    this.scene.add(cart)

    const post = new Mesh(new CylinderGeometry(0.05, 0.07, 0.9, 5), lambert(0x6b5344))
    post.position.set(-1.15, 0.45, 3.4)
    const glow = new Mesh(new SphereGeometry(0.16, 8, 6), lambert(0xf6c453))
    glow.position.set(-1.15, 1.02, 3.4)
    this.scene.add(post, glow)

    const letterDisc = new Mesh(new CircleGeometry(0.5, 12), lambert(0xe7c56a))
    letterDisc.rotation.x = -Math.PI / 2
    letterDisc.position.set(LETTER_X, 0.02, STAND_Z)
    const numberDisc = new Mesh(new CircleGeometry(0.5, 12), lambert(0xe7b07a))
    numberDisc.rotation.x = -Math.PI / 2
    numberDisc.position.set(NUMBER_X, 0.02, STAND_Z)
    this.scene.add(letterDisc, numberDisc)

    const faceMat = new MeshLambertMaterial({ map: atlas, color: 0xffffff })
    for (let i = 0; i < 3; i++) {
      const stone = new Mesh(new BoxGeometry(0.82, 0.96, 0.36), lambert(0xd9d2c5))
      const face = new Mesh(new PlaneGeometry(0.62, 0.62), faceMat)
      face.geometry = face.geometry.clone()
      this.stones.push(stone)
      this.stoneFaces.push(face)
      this.scene.add(stone, face)

      const tile = new Mesh(new BoxGeometry(0.78, 0.78, 0.1), lambert(0xf7f1e6))
      const tileFace = new Mesh(new PlaneGeometry(0.62, 0.62), faceMat)
      tileFace.geometry = tileFace.geometry.clone()
      this.tiles.push(tile)
      this.tileFaces.push(tileFace)
      this.scene.add(tile, tileFace)

      const board = new Mesh(new BoxGeometry(1.2, 0.08, 0.62), lambert(0xe7d7b8))
      this.boards.push(board)
      this.scene.add(board)
    }

    this.apples = new InstancedMesh(new SphereGeometry(0.09, 6, 5), lambert(0xd64b4b), MAX_APPLES)
    this.apples.frustumCulled = false
    this.scene.add(this.apples)
    this.clearApples()

    this.resize()
    this.showWalk()
    this.renderOnce()
  }

  static async create(canvas: HTMLCanvasElement): Promise<World> {
    const atlas = await makeAtlas()
    return new World(canvas, atlas)
  }

  private addHouse(x: number, z: number, wall: number, roof: number): void {
    const walls = new Mesh(new BoxGeometry(1.7, 1.15, 1.35), lambert(wall))
    walls.position.set(x, 0.58, z)
    const top = new Mesh(new ConeGeometry(1.25, 0.7, 4), lambert(roof))
    top.position.set(x, 1.4, z)
    top.rotation.y = Math.PI / 4
    this.scene.add(walls, top)
  }

  private addTree(x: number, z: number): void {
    const trunk = new Mesh(new CylinderGeometry(0.1, 0.14, 0.7, 5), lambert(0x8a6244))
    trunk.position.set(x, 0.35, z)
    const leaves = new Mesh(new ConeGeometry(0.62, 1.25, 6), lambert(0x6a8f4e))
    leaves.position.set(x, 1.2, z)
    this.scene.add(trunk, leaves)
  }

  resize(): void {
    const width = this.renderer.domElement.clientWidth || window.innerWidth
    const height = this.renderer.domElement.clientHeight || window.innerHeight
    const scale = Math.min(1, 720 / Math.max(1, height))
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(Math.max(2, Math.round(width * scale)), Math.max(2, Math.round(height * scale)), false)
    this.camera.aspect = width / Math.max(1, height)
    this.camera.updateProjectionMatrix()
    this.renderOnce()
  }

  stats(): FrameStats {
    return {
      calls: this.maxCalls,
      triangles: this.maxTriangles,
      pixelRatio: this.renderer.getPixelRatio(),
      height: this.renderer.domElement.height,
    }
  }

  screenPoint(kind: 'letters' | 'numbers' | 'choice', index = 0): { x: number; y: number } {
    const point =
      kind === 'letters'
        ? new Vector3(LETTER_X, 0.8, FOCUS_Z)
        : kind === 'numbers'
          ? new Vector3(NUMBER_X, 0.7, -1.45)
          : (this.choicePoints[index] ?? new Vector3())
    return this.project(point)
  }

  pick(clientX: number, clientY: number): PickResult {
    if (this.mode !== 'walk') {
      const index = this.nearestChoice(clientX, clientY, 96)
      return index < 0 ? { type: 'none' } : { type: 'choice', index }
    }
    const letters = this.project(new Vector3(LETTER_X, 0.8, FOCUS_Z))
    const numbers = this.project(new Vector3(NUMBER_X, 0.7, -1.45))
    if (Math.hypot(clientX - letters.x, clientY - letters.y) < 110) return { type: 'place', place: 'letters' }
    if (Math.hypot(clientX - numbers.x, clientY - numbers.y) < 110) return { type: 'place', place: 'numbers' }
    const hit = this.groundHit(clientX, clientY)
    return hit ? { type: 'ground', x: hit.x, z: hit.z } : { type: 'none' }
  }

  walkTo(x: number, z: number): void {
    if (this.mode !== 'walk') return
    this.target = { x: clamp(x, -6.2, 6.2), z: clamp(z, -0.15, 6.2), yaw: null, place: null }
    this.kick()
  }

  walkToPlace(place: Place): void {
    if (this.mode !== 'walk') return
    const x = place === 'letters' ? LETTER_X : NUMBER_X
    this.target = { x, z: STAND_Z, yaw: 0, place }
    this.kick()
  }

  halt(): void {
    this.target = null
    this.speed = 0
    this.renderOnce()
  }

  prepareGreen(): void {
    this.mode = 'walk'
    this.target = null
    this.speed = 0
    this.showWalk()
    this.renderOnce()
  }

  atActivity(): boolean {
    return this.standNear() != null
  }

  leave(): void {
    const here = this.standNear()
    if (here) this.cool[here] = true
    this.mode = 'walk'
    this.showWalk()
    this.target = { x: 0, z: 4.8, yaw: null, place: null }
    this.kick()
  }

  showLetters(glyphs: string[]): void {
    this.mode = 'letters'
    this.target = null
    this.speed = 0
    this.placeCamera(LETTER_X)
    this.layoutStones(glyphs)
    this.hideTiles()
    this.hideBoards()
    this.clearApples()
    this.choiceMeshes = this.stones.slice()
    this.choicePoints = this.stones.map((stone) => stone.position.clone())
    this.clearHighlight()
    this.renderOnce()
  }

  showSet(count: number, numerals: string[]): void {
    this.mode = 'numbers'
    this.target = null
    this.speed = 0
    this.placeCamera(NUMBER_X)
    this.hideStones()
    this.layoutSet(count, numerals)
    this.renderOnce()
  }

  showGroups(numeral: string, counts: number[]): void {
    this.mode = 'numbers'
    this.target = null
    this.speed = 0
    this.placeCamera(NUMBER_X)
    this.hideStones()
    this.layoutGroups(numeral, counts)
    this.renderOnce()
  }

  highlight(index: number | null): void {
    this.clearHighlight()
    if (index == null) {
      this.renderOnce()
      return
    }
    const mesh = this.choiceMeshes[index]
    if (!mesh) return
    ;(mesh.material as MeshLambertMaterial).color.setHex(0xf3d48a)
    this.renderOnce()
  }

  private showWalk(): void {
    this.layoutStones(['S', 'a', 't'])
    this.hideTiles()
    this.hideBoards()
    this.placeApples([
      new Vector3(NUMBER_X - 0.18, 0.82, -1.45),
      new Vector3(NUMBER_X + 0.18, 0.82, -1.45),
      new Vector3(NUMBER_X, 0.82, -1.28),
      new Vector3(NUMBER_X, 0.82, -1.62),
    ])
    this.choiceMeshes = []
    this.choicePoints = []
    this.clearHighlight()
  }

  private layoutStones(glyphs: string[]): void {
    const xs = [LETTER_X - 1.25, LETTER_X, LETTER_X + 1.25]
    for (let i = 0; i < 3; i++) {
      const stone = this.stones[i]
      const face = this.stoneFaces[i]
      stone.visible = true
      face.visible = true
      stone.position.set(xs[i], 0.72, FOCUS_Z)
      face.position.set(xs[i], 0.8, FOCUS_Z + 0.2)
      setGlyph(face, glyphs[i] ?? 's')
    }
  }

  private hideStones(): void {
    for (const mesh of this.stones) mesh.visible = false
    for (const mesh of this.stoneFaces) mesh.visible = false
  }

  private hideTiles(): void {
    for (const mesh of this.tiles) mesh.visible = false
    for (const mesh of this.tileFaces) mesh.visible = false
  }

  private hideBoards(): void {
    for (const mesh of this.boards) mesh.visible = false
  }

  private layoutSet(count: number, numerals: string[]): void {
    const xs = [NUMBER_X - 0.95, NUMBER_X, NUMBER_X + 0.95]
    for (let i = 0; i < 3; i++) {
      const tile = this.tiles[i]
      const face = this.tileFaces[i]
      tile.visible = true
      face.visible = true
      tile.scale.set(0.7, 0.7, 1)
      face.scale.set(0.7, 0.7, 1)
      tile.position.set(xs[i], 0.78, STAND_Z - 1.7)
      face.position.set(xs[i], 0.78, STAND_Z - 1.63)
      setGlyph(face, numerals[i] ?? '0')
    }
    const board = this.boards[0]
    board.visible = true
    board.position.set(NUMBER_X, 1.02, STAND_Z - 2.35)
    this.boards[1].visible = false
    this.boards[2].visible = false
    this.placeApples(framePoints(count, NUMBER_X, STAND_Z - 2.35, 0.24, 1.22))
    this.choiceMeshes = this.tiles.slice()
    this.choicePoints = this.tiles.map((tile) => tile.position.clone())
    this.clearHighlight()
  }

  private layoutGroups(numeral: string, counts: number[]): void {
    const xs = [NUMBER_X - 1.35, NUMBER_X, NUMBER_X + 1.35]
    this.tiles[0].visible = true
    this.tileFaces[0].visible = true
    this.tiles[0].scale.set(0.85, 0.85, 1)
    this.tileFaces[0].scale.set(0.85, 0.85, 1)
    this.tiles[0].position.set(NUMBER_X, 1.28, STAND_Z - 2.2)
    this.tileFaces[0].position.set(NUMBER_X, 1.28, STAND_Z - 2.13)
    setGlyph(this.tileFaces[0], numeral)
    this.tiles[1].visible = false
    this.tiles[2].visible = false
    this.tileFaces[1].visible = false
    this.tileFaces[2].visible = false
    const points: Vector3[] = []
    for (let i = 0; i < 3; i++) {
      const board = this.boards[i]
      board.visible = true
      board.position.set(xs[i], 0.62, STAND_Z - 1.55)
      points.push(...framePoints(counts[i] ?? 0, xs[i], STAND_Z - 1.55, 0.16, 0.86))
    }
    this.placeApples(points)
    this.choiceMeshes = this.boards.slice()
    this.choicePoints = this.boards.map((board) => board.position.clone().setY(0.8))
    this.clearHighlight()
  }

  private placeCamera(x: number): void {
    this.camera.position.set(x, EYE, STAND_Z)
    this.camera.rotation.set(0, 0, 0)
  }

  private clearHighlight(): void {
    for (const stone of this.stones) (stone.material as MeshLambertMaterial).color.setHex(0xd9d2c5)
    for (const tile of this.tiles) (tile.material as MeshLambertMaterial).color.setHex(0xf7f1e6)
    for (const board of this.boards) (board.material as MeshLambertMaterial).color.setHex(0xe7d7b8)
  }

  private clearApples(): void {
    this.placeApples([])
  }

  private placeApples(points: Vector3[]): void {
    if (!this.apples) return
    for (let i = 0; i < MAX_APPLES; i++) {
      const point = points[i]
      if (point) {
        this.dummy.position.copy(point)
        this.dummy.scale.setScalar(1)
      } else {
        this.dummy.position.set(0, -5, 0)
        this.dummy.scale.setScalar(0)
      }
      this.dummy.rotation.set(0, 0, 0)
      this.dummy.updateMatrix()
      this.apples.setMatrixAt(i, this.dummy.matrix)
    }
    this.apples.instanceMatrix.needsUpdate = true
  }

  private standNear(): Place | null {
    if (this.distanceTo(LETTER_X, STAND_Z) < 0.9) return 'letters'
    if (this.distanceTo(NUMBER_X, STAND_Z) < 0.9) return 'numbers'
    return null
  }

  private distanceTo(x: number, z: number): number {
    return Math.hypot(this.camera.position.x - x, this.camera.position.z - z)
  }

  private project(point: Vector3): { x: number; y: number } {
    const projected = point.clone().project(this.camera)
    const rect = this.renderer.domElement.getBoundingClientRect()
    return {
      x: (projected.x * 0.5 + 0.5) * rect.width + rect.left,
      y: (-projected.y * 0.5 + 0.5) * rect.height + rect.top,
    }
  }

  private nearestChoice(clientX: number, clientY: number, padding: number): number {
    let best = -1
    let bestDist = padding
    for (let i = 0; i < this.choicePoints.length; i++) {
      const screen = this.project(this.choicePoints[i])
      const dist = Math.hypot(clientX - screen.x, clientY - screen.y)
      if (dist < bestDist) {
        best = i
        bestDist = dist
      }
    }
    return best
  }

  private groundHit(clientX: number, clientY: number): Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return null
    this.pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hits = this.raycaster.intersectObject(this.ground, false)
    return hits.length > 0 ? hits[0].point : null
  }

  private kick(): void {
    if (this.reduced && this.target) {
      this.camera.position.x = this.target.x
      this.camera.position.z = this.target.z
      this.camera.position.y = EYE
      if (this.target.yaw != null) this.camera.rotation.y = this.target.yaw
      const place = this.target.place
      this.target = null
      this.speed = 0
      if (place) this.onArrive?.(place)
      this.renderOnce()
      return
    }
    if (!this.looping) {
      this.looping = true
      this.lastTime = performance.now()
      requestAnimationFrame((now) => this.frame(now))
    }
  }

  private frame(now: number): void {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000)
    this.lastTime = now
    const moving = this.step(dt)
    this.draw()
    if (moving) requestAnimationFrame((next) => this.frame(next))
    else this.looping = false
  }

  private step(dt: number): boolean {
    const target = this.target
    if (!target) {
      this.speed = 0
      return false
    }
    const dx = target.x - this.camera.position.x
    const dz = target.z - this.camera.position.z
    const dist = Math.hypot(dx, dz)
    let desired = yawTo(dx, dz)
    if (target.yaw != null && dist < 1.25) desired = target.yaw
    const turn = TURN * dt
    let delta = desired - this.camera.rotation.y
    while (delta > Math.PI) delta -= Math.PI * 2
    while (delta < -Math.PI) delta += Math.PI * 2
    this.camera.rotation.y += Math.max(-turn, Math.min(turn, delta))
    this.camera.rotation.x = 0
    this.camera.rotation.z = 0
    this.camera.position.y = EYE
    if (dist < 0.08) {
      this.camera.position.x = target.x
      this.camera.position.z = target.z
      if (target.yaw != null) this.camera.rotation.y = target.yaw
      const place = target.place
      this.target = null
      this.speed = 0
      if (place) this.onArrive?.(place)
      return false
    }
    const speedGoal = Math.min(WALK_SPEED, dist * 2.2)
    this.speed = approach(this.speed, speedGoal, 2.4 * dt)
    this.camera.position.x += (dx / dist) * this.speed * dt
    this.camera.position.z += (dz / dist) * this.speed * dt
    this.maybeArrive()
    return this.target != null
  }

  private maybeArrive(): void {
    if (this.mode !== 'walk') return
    const places: Place[] = ['letters', 'numbers']
    for (const place of places) {
      const x = place === 'letters' ? LETTER_X : NUMBER_X
      const dist = this.distanceTo(x, STAND_Z)
      if (this.cool[place]) {
        if (dist > 1.8) this.cool[place] = false
        continue
      }
      if (dist < 0.7 && (this.target == null || this.target.place == null)) {
        this.target = { x, z: STAND_Z, yaw: 0, place }
        return
      }
    }
  }

  private renderOnce(): void {
    if (this.looping) return
    this.draw()
  }

  private draw(): void {
    this.renderer.render(this.scene, this.camera)
    this.noteStats()
  }

  private noteStats(): void {
    const calls = this.renderer.info.render.calls
    const triangles = this.renderer.info.render.triangles
    if (calls > this.maxCalls) this.maxCalls = calls
    if (triangles > this.maxTriangles) this.maxTriangles = triangles
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function framePoints(count: number, x: number, z: number, spacing: number, y = 0.9): Vector3[] {
  const points: Vector3[] = []
  for (let i = 0; i < count; i++) {
    const col = i % 5
    const row = Math.floor(i / 5)
    points.push(new Vector3(x + (col - 2) * spacing, y, z + (row === 0 ? -spacing * 0.55 : spacing * 0.55)))
  }
  return points
}
