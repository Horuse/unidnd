import { describe, expect, it } from 'bun:test'

import { centerPoint, closestCenter, cursorOver, overlap, type Zone } from '../src/collision'
import { rect } from '../src/geometry'

const zone = (target: number, x: number, y = 0, size = 100): Zone<number> => ({
	containerId: 'c',
	place: target,
	rect: rect(x, y, size, size)
})
const at = { x: 0, y: 0 }

describe('collision edges', () => {
	it('every algorithm returns null for no zones', () => {
		const ghost = rect(0, 0, 10, 10)
		expect(centerPoint({ zones: [], pointer: at, ghost })).toBeNull()
		expect(closestCenter({ zones: [], pointer: at, ghost })).toBeNull()
		expect(cursorOver({ zones: [], pointer: at, ghost })).toBeNull()
		expect(overlap()({ zones: [], pointer: at, ghost })).toBeNull()
	})

	it('centerPoint and cursorOver return null in a gap between zones', () => {
		const zones = [zone(0, 0), zone(1, 150)]
		expect(
			centerPoint({
				zones,
				pointer: { x: 125, y: 50 },
				ghost: rect(105, 30, 40, 40)
			})
		).toBeNull()
		expect(
			cursorOver({
				zones,
				pointer: { x: 125, y: 50 },
				ghost: rect(0, 0, 1, 1)
			})
		).toBeNull()
	})

	it('the first zone wins when the point is on a shared border', () => {
		const zones = [zone(0, 0), zone(1, 100)]
		expect(
			cursorOver({
				zones,
				pointer: { x: 100, y: 50 },
				ghost: rect(0, 0, 1, 1)
			})?.place
		).toBe(0)
	})

	it('closestCenter keeps the first zone on a tie', () => {
		const zones = [zone(0, 0), zone(1, 200)]
		expect(closestCenter({ zones, pointer: at, ghost: rect(145, 45, 10, 10) })?.place).toBe(0)
	})

	it('overlap with zero threshold needs real area, not a touching edge', () => {
		const zones = [zone(0, 100)]
		expect(overlap()({ zones, pointer: at, ghost: rect(60, 0, 40, 40) })).toBeNull()
		expect(overlap()({ zones, pointer: at, ghost: rect(61, 0, 40, 40) })?.place).toBe(0)
	})

	it('a percent threshold uses the smaller side of the ghost', () => {
		const zones = [zone(0, 0, 0, 1000)]
		const wide = rect(990, 0, 100, 20)
		expect(overlap('50%')({ zones, pointer: at, ghost: wide })).toBeNull()
		expect(overlap('50%')({ zones, pointer: at, ghost: rect(900, 0, 100, 20) })?.place).toBe(0)
	})

	it('overlap needs both axes above the threshold', () => {
		const zones = [zone(0, 0)]
		expect(overlap(10)({ zones, pointer: at, ghost: rect(50, 95, 40, 40) })).toBeNull()
	})
})
