declare module 'three' {
  export class Vector3 {
    constructor(x?: number, y?: number, z?: number)
    x: number
    y: number
    z: number
    set(x: number, y: number, z: number): this
    setY(y: number): this
    copy(v: Vector3): this
    clone(): Vector3
    project(camera: PerspectiveCamera): Vector3
  }

  export class Vector2 {
    set(x: number, y: number): this
  }

  export class Euler {
    order: string
    x: number
    y: number
    z: number
    set(x: number, y: number, z: number): void
  }

  export class Color {
    constructor(hex: number)
  }

  export class Object3D {
    position: Vector3
    rotation: Euler
    scale: { set(x: number, y: number, z: number): void; setScalar(v: number): void }
    visible: boolean
    matrix: object
    frustumCulled: boolean
    updateMatrix(): void
    add(...objects: Object3D[]): this
  }

  export class BufferGeometry {
    clone(): BufferGeometry
    getAttribute(name: string): BufferAttribute
  }

  export class BufferAttribute {
    array: Float32Array
    needsUpdate: boolean
  }

  export class Material {
    color: { setHex(hex: number): void }
  }

  export class MeshLambertMaterial extends Material {
    constructor(params?: object)
  }

  export class Mesh extends Object3D {
    constructor(geometry?: BufferGeometry, material?: Material)
    geometry: BufferGeometry
    material: Material
  }

  export class InstancedMesh extends Mesh {
    constructor(geometry: BufferGeometry, material: Material, count: number)
    instanceMatrix: { needsUpdate: boolean }
    setMatrixAt(index: number, matrix: object): void
  }

  export class Scene extends Object3D {}

  export class PerspectiveCamera extends Object3D {
    constructor(fov: number, aspect: number, near: number, far: number)
    aspect: number
    updateProjectionMatrix(): void
  }

  export class WebGLRenderer {
    constructor(params?: object)
    shadowMap: { enabled: boolean }
    outputColorSpace: unknown
    toneMapping: unknown
    domElement: HTMLCanvasElement
    info: { render: { calls: number; triangles: number } }
    setClearColor(color: Color, alpha: number): void
    setPixelRatio(n: number): void
    setSize(w: number, h: number, updateStyle: boolean): void
    getPixelRatio(): number
    render(scene: Scene, camera: PerspectiveCamera): void
  }

  export class Raycaster {
    setFromCamera(pointer: Vector2, camera: PerspectiveCamera): void
    intersectObject(object: Object3D, recursive: boolean): { point: Vector3 }[]
  }

  export class CanvasTexture {
    constructor(image: HTMLCanvasElement)
    colorSpace: unknown
    magFilter: unknown
    minFilter: unknown
    generateMipmaps: boolean
    needsUpdate: boolean
  }

  export class BoxGeometry extends BufferGeometry {
    constructor(w: number, h: number, d: number)
  }
  export class PlaneGeometry extends BufferGeometry {
    constructor(w: number, h: number)
  }
  export class CircleGeometry extends BufferGeometry {
    constructor(r: number, segments: number)
  }
  export class ConeGeometry extends BufferGeometry {
    constructor(r: number, h: number, segments: number)
  }
  export class CylinderGeometry extends BufferGeometry {
    constructor(radiusTop: number, radiusBottom: number, h: number, segments: number)
  }
  export class SphereGeometry extends BufferGeometry {
    constructor(r: number, widthSegments: number, heightSegments: number)
  }
  export class HemisphereLight extends Object3D {
    constructor(sky: number, ground: number, intensity: number)
  }
  export class DirectionalLight extends Object3D {
    constructor(color: number, intensity: number)
  }

  export const SRGBColorSpace: unknown
  export const NoToneMapping: unknown
  export const LinearFilter: unknown
  export const LinearMipmapLinearFilter: unknown
}
