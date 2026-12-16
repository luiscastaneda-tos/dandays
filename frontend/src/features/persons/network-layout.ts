import type { PersonsGraphNode } from '@/features/persons/types'

export const GRAPH_WIDTH = 760
export const GRAPH_HEIGHT = 560
export const GRAPH_CENTER = { x: GRAPH_WIDTH / 2, y: GRAPH_HEIGHT / 2 } as const

const SINGLE_RING_LIMIT = 24
const INNER_RING_CAPACITY = 48

export type PositionedGraphNode = {
  node: PersonsGraphNode
  x: number
  y: number
  ring: 'single' | 'inner' | 'outer'
}

function placeRing(
  nodes: readonly PersonsGraphNode[],
  rx: number,
  ry: number,
  startAngle: number,
  ring: PositionedGraphNode['ring'],
): PositionedGraphNode[] {
  const count = nodes.length
  if (count === 0) {
    return []
  }
  const step = (Math.PI * 2) / count
  return nodes.map((node, index) => {
    const angle = startAngle + index * step
    return {
      node,
      x: Math.round((GRAPH_CENTER.x + Math.cos(angle) * rx) * 10) / 10,
      y: Math.round((GRAPH_CENTER.y + Math.sin(angle) * ry) * 10) / 10,
      ring,
    }
  })
}

export function layoutNetworkNodes(nodes: readonly PersonsGraphNode[]): PositionedGraphNode[] {
  if (nodes.length === 0) {
    return []
  }
  if (nodes.length <= SINGLE_RING_LIMIT) {
    return placeRing(nodes, 260, 192, -Math.PI / 2, 'single')
  }

  const linked = nodes.filter((node) => node.linked)
  const unlinked = nodes.filter((node) => !node.linked)

  let innerNodes: PersonsGraphNode[]
  let outerNodes: PersonsGraphNode[]
  if (linked.length > 0 && unlinked.length > 0 && linked.length <= INNER_RING_CAPACITY) {
    innerNodes = linked
    outerNodes = unlinked
  } else {
    const ordered = [...linked, ...unlinked]
    const innerCount = Math.min(INNER_RING_CAPACITY, Math.ceil(ordered.length * 0.4))
    innerNodes = ordered.slice(0, innerCount)
    outerNodes = ordered.slice(innerCount)
  }

  const outerOffset = outerNodes.length > 0 ? Math.PI / outerNodes.length : 0
  return [
    ...placeRing(innerNodes, 185, 134, -Math.PI / 2, 'inner'),
    ...placeRing(outerNodes, 315, 224, -Math.PI / 2 + outerOffset, 'outer'),
  ]
}

export function buildMutualEdgePath(
  from: { x: number; y: number },
  to: { x: number; y: number },
): string {
  const midX = (from.x + to.x) / 2
  const midY = (from.y + to.y) / 2
  const dx = midX - GRAPH_CENTER.x
  const dy = midY - GRAPH_CENTER.y
  const distanceFromCenter = Math.hypot(dx, dy)
  const chordLength = Math.hypot(to.x - from.x, to.y - from.y)
  const bulge = Math.min(92, Math.max(36, chordLength * 0.24))

  let ctrlX: number
  let ctrlY: number
  if (distanceFromCenter < 12) {
    const perpX = -(to.y - from.y) / (chordLength || 1)
    const perpY = (to.x - from.x) / (chordLength || 1)
    ctrlX = midX + perpX * bulge
    ctrlY = midY + perpY * bulge
  } else {
    ctrlX = midX + (dx / distanceFromCenter) * bulge
    ctrlY = midY + (dy / distanceFromCenter) * bulge
  }

  const clampedX = Math.max(16, Math.min(GRAPH_WIDTH - 16, Math.round(ctrlX * 10) / 10))
  const clampedY = Math.max(16, Math.min(GRAPH_HEIGHT - 16, Math.round(ctrlY * 10) / 10))
  return `M ${String(from.x)} ${String(from.y)} Q ${String(clampedX)} ${String(clampedY)} ${String(to.x)} ${String(to.y)}`
}
