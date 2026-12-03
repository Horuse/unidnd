import { describe, expect, it } from 'bun:test'

import { rect } from '../src/geometry'
import { gridZones } from '../src/layout/grid'
import type { ListItem } from '../src/layout/list'

const cell = (index: number, x: number, y: number, w = 100, h = 100): ListItem => ({
	id: `i${index}`,
	index,
	rect: rect(x, y, w, h)
})
const bounds = rect(0, 0, 400, 400)

describe('gridZones', () => {
	it('gives two zones per item and insert indexes 0..n', () => {
		const zones = gridZones([cell(0, 0, 0), cell(1, 100, 0)], 'row', bounds, -1)
		expect(zones).toHaveLength(4)
		expect(new Set(zones.map((z) => z.target.index))).toEqual(new Set([0, 1, 2]))
	})

	it('puts the before zone left of the after zone in row flow', () => {
		const zones = gridZones([cell(0, 100, 0), cell(1, 200, 0)], 'row', bounds, -1)
		const before = zones.find((z) => z.target.index === 0)
		const after = zones.find((z) => z.target.index === 1)
		expect((before?.rect.x ?? 0) < (after?.rect.x ?? 0)).toBe(true)
	})

	it('uses y as the main axis in column flow', () => {
		const zones = gridZones([cell(0, 0, 0), cell(1, 0, 100)], 'column', bounds, -1)
		const before = zones.find((z) => z.target.index === 0)
		const after = zones.find((z) => z.target.index === 1)
		expect((before?.rect.y ?? 0) < (after?.rect.y ?? 0)).toBe(true)
	})

	it('keeps zones valid when a tall item spans into the next track', () => {
		const items = [cell(0, 0, 0, 100, 210), cell(1, 110, 0), cell(2, 110, 110)]
		for (const zone of gridZones(items, 'row', bounds, -1)) {
			expect(zone.rect.height).toBeGreaterThan(0)
			expect(zone.rect.width).toBeGreaterThan(0)
		}
	})
})
