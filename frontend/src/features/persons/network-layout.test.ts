import { describe, expect, it } from 'vitest'
import {
  buildMutualEdgePath,
  GRAPH_HEIGHT,
  GRAPH_WIDTH,
  layoutNetworkNodes,
} from '@/features/persons/network-layout'
import type { PersonsGraphNode } from '@/features/persons/types'

function makeNodes(count: number, linkedRatio = 0.5): PersonsGraphNode[] {
  const linkedCount = Math.floor(count * linkedRatio)
  return Array.from({ length: count }, (_, index) => ({
    personId: `person-${String(index + 1)}`,
    displayName: `Persona ${String(index + 1)}`,
    relationship: null,
    username: index < linkedCount ? `user${String(index + 1)}` : null,
    avatarUrl: null,
    linked: index < linkedCount,
  }))
}

describe('layoutNetworkNodes', () => {
  it('places up to 24 nodes in a single balanced ring inside bounds', () => {
    for (const count of [1, 2, 10, 24]) {
      const positioned = layoutNetworkNodes(makeNodes(count))
      expect(positioned).toHaveLength(count)
      for (const item of positioned) {
        expect(item.ring).toBe('single')
        expect(Number.isFinite(item.x)).toBe(true)
        expect(Number.isFinite(item.y)).toBe(true)
        expect(item.x).toBeGreaterThan(0)
        expect(item.x).toBeLessThan(GRAPH_WIDTH)
        expect(item.y).toBeGreaterThan(0)
        expect(item.y).toBeLessThan(GRAPH_HEIGHT)
      }
    }
  })

  it('uses two concentric rings above 24 nodes with linked persons inside up to 150 nodes', () => {
    const twentyFive = layoutNetworkNodes(makeNodes(25, 0.4))
    expect(twentyFive).toHaveLength(25)
    expect(
      twentyFive.filter((item) => item.ring === 'inner').every((item) => item.node.linked),
    ).toBe(true)
    expect(
      twentyFive.filter((item) => item.ring === 'outer').every((item) => !item.node.linked),
    ).toBe(true)

    const oneFifty = layoutNetworkNodes(makeNodes(150, 0.6))
    expect(oneFifty).toHaveLength(150)
    expect(oneFifty.some((item) => item.ring === 'inner')).toBe(true)
    expect(oneFifty.some((item) => item.ring === 'outer')).toBe(true)
    for (const item of oneFifty) {
      expect(item.x).toBeGreaterThan(0)
      expect(item.x).toBeLessThan(GRAPH_WIDTH)
      expect(item.y).toBeGreaterThan(0)
      expect(item.y).toBeLessThan(GRAPH_HEIGHT)
    }
  })

  it('produces valid quadratic SVG paths curving away from center', () => {
    const path = buildMutualEdgePath({ x: 380, y: 88 }, { x: 600, y: 200 })
    expect(path).toMatch(/^M [\d.]+ [\d.]+ Q [\d.]+ [\d.]+ [\d.]+ [\d.]+$/)

    const oppositePath = buildMutualEdgePath({ x: 120, y: 280 }, { x: 640, y: 280 })
    expect(oppositePath).toMatch(/^M [\d.]+ [\d.]+ Q [\d.]+ [\d.]+ [\d.]+ [\d.]+$/)
  })
})
