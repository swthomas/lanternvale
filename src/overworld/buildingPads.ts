/** Keep a walkable ring around buildings so a child can circle them and reach the door. */

type PadMap = {
  w: number
  h: number
  solid: boolean[]
  fluid: boolean[]
  trees: { x: number; y: number }[]
  bushes: { x: number; y: number }[]
}

export type BuildingPad = {
  x: number
  y: number
  clear: number
  foot: number
}

export function clearBuildingPads(map: PadMap, pads: BuildingPad[], houses: { x: number; y: number }[] = []): void {
  const at = (x: number, y: number) => y * map.w + x
  const inHouse = (x: number, y: number) => houses.some((house) => x >= house.x && x < house.x + 3 && y >= house.y && y < house.y + 3)
  for (const pad of pads) {
    for (let i = map.trees.length - 1; i >= 0; i--) {
      const tree = map.trees[i]!
      if (Math.hypot(tree.x + 0.5 - pad.x, tree.y + 0.5 - pad.y) < pad.clear) {
        if (tree.x >= 0 && tree.y >= 0 && tree.x < map.w && tree.y < map.h && !map.fluid[at(tree.x, tree.y)]) {
          map.solid[at(tree.x, tree.y)] = false
        }
        map.trees.splice(i, 1)
      }
    }
    for (let i = map.bushes.length - 1; i >= 0; i--) {
      const bush = map.bushes[i]!
      if (Math.hypot(bush.x + 0.5 - pad.x, bush.y + 0.5 - pad.y) < pad.clear) {
        if (bush.x >= 0 && bush.y >= 0 && bush.x < map.w && bush.y < map.h && !map.fluid[at(bush.x, bush.y)]) {
          map.solid[at(bush.x, bush.y)] = false
        }
        map.bushes.splice(i, 1)
      }
    }
    const minX = Math.max(1, Math.floor(pad.x - pad.clear))
    const maxX = Math.min(map.w - 2, Math.ceil(pad.x + pad.clear))
    const minY = Math.max(1, Math.floor(pad.y - pad.clear))
    const maxY = Math.min(map.h - 2, Math.ceil(pad.y + pad.clear))
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const i = at(x, y)
        if (map.fluid[i]) continue
        const cx = x + 0.5
        const cy = y + 0.5
        const dist = Math.hypot(cx - pad.x, cy - pad.y)
        if (dist > pad.clear) continue
        const southDoor = cy >= pad.y + 0.15 && Math.abs(cx - pad.x) < 0.85
        if (inHouse(x, y)) continue
        if (dist <= pad.foot && !southDoor) map.solid[i] = true
        else map.solid[i] = false
      }
    }
  }
}

export function padsForProps(
  props: { kind: string; x: number; y: number }[],
  houses: { x: number; y: number }[] = [],
): BuildingPad[] {
  const pads: BuildingPad[] = []
  void houses
  for (const prop of props) {
    if (prop.kind === 'lighthouse') pads.push({ x: prop.x, y: prop.y, clear: 2.7, foot: 0.78 })
    else if (prop.kind === 'treehouse') pads.push({ x: prop.x, y: prop.y, clear: 2.6, foot: 1.05 })
    else if (prop.kind === 'cottage' || prop.kind === 'barn' || prop.kind === 'bakery' || prop.kind === 'market' || prop.kind === 'outpost' || prop.kind === 'targets' || prop.kind === 'gazebo') {
      pads.push({ x: prop.x, y: prop.y, clear: 2.3, foot: 0.72 })
    }
  }
  return pads
}
