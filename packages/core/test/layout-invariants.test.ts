import { describe, expect, it } from 'bun:test'

import { rect } from '../src/geometry'
import { gridCells, gridHalves, gridZones } from '../src/layout/grid'
import {
	listCells,
	listDisplacement,
	listHalves,
	type ListItem,
	listNavigate,
	listZones
} from '../src/layout/list'

const COUNT = 6
const STEP = 60

function column(count: number, skip = -1): ListItem[] {
	return Array.from({ length: count }, (_, index) => index)
		.filter((index) => index !== skip)
		.map((index) => ({ id: `i${index}`, index, rect: rect(0, index * STEP, 100, 50) }))
}

describe('listZones tile the list', () => {
	for (const dragged of [-1, 0, 2, COUNT - 1]) {
		it(`leave no gap and no overlap along the axis, dragged ${String(dragged)}`, () => {
			const items = column(COUNT, dragged)
			const bounds = rect(0, 0, 100, COUNT * STEP + 100)
			const zones = listZones(items, 'y', bounds, dragged)
			let cursor = zones[0]?.rect.y ?? NaN
			expect(cursor).toBe(0)
			for (const zone of zones) {
				expect(zone.rect.y).toBeCloseTo(cursor, 6)
				expect(zone.rect.height).toBeGreaterThan(0)
				cursor += zone.rect.height
			}
			expect(cursor).toBeCloseTo(bounds.height, 6)
		})
	}

	it('gives each insert index once, from 0 to the item count', () => {
		const zones = listZones(column(COUNT), 'y', rect(0, 0, 100, 500), -1)
		expect(zones.map((z) => z.target.index)).toEqual([0, 1, 2, 3, 4, 5, 6])
	})

	it('the zone of an index covers the boundary between its neighbours', () => {
		const items = column(3)
		const zones = listZones(items, 'y', rect(0, 0, 100, 400), -1)
		const between = zones.find((z) => z.target.index === 1)
		const boundary = 25 + 5 + 30
		expect(between?.rect.y).toBeLessThanOrEqual(boundary)
		expect((between?.rect.y ?? 0) + (between?.rect.height ?? 0)).toBeGreaterThanOrEqual(
			boundary
		)
	})

	it('keeps the cross axis of the bounds', () => {
		for (const zone of listZones(column(3), 'y', rect(7, 0, 90, 400), -1)) {
			expect(zone.rect.x).toBe(7)
			expect(zone.rect.width).toBe(90)
		}
	})

	it('an empty list is never smaller than the minimum drop area', () => {
		const [zone] = listZones([], 'x', rect(0, 0, 0, 5), -1)
		expect(zone?.rect.height).toBe(20)
	})

	it('items that start after the bounds start still get a zone from the bounds edge', () => {
		const items: ListItem[] = [{ id: 'a', index: 0, rect: rect(0, 40, 100, 50) }]
		const zones = listZones(items, 'y', rect(0, 0, 100, 200), -1)
		expect(zones[0]?.rect.y).toBe(0)
		expect(zones[0]?.rect.height).toBe(65)
	})
})

/** Final slot of every item after the displacement, and the slot of the gap. */
function slots(draggedIndex: number, target: number): { moved: number[]; gap: number } {
	const items = column(COUNT).map(({ id, index }) => ({ id, index }))
	const offsets = listDisplacement(items, 'y', STEP, draggedIndex, { index: target })
	const moved = items
		.filter((item) => item.index !== draggedIndex)
		.map((item) => item.index + (offsets.get(item.id)?.y ?? 0) / STEP)
	const gap = Array.from({ length: COUNT }, (_, slot) => slot).find(
		(slot) => !moved.includes(slot)
	)
	return { moved, gap: gap ?? -1 }
}

describe('listDisplacement is a valid reorder', () => {
	for (let dragged = 0; dragged < COUNT; dragged++) {
		for (let target = 0; target < COUNT; target++) {
			it(`moving ${String(dragged)} to ${String(target)} keeps one gap at the target`, () => {
				const { moved, gap } = slots(dragged, target)
				expect(new Set(moved).size).toBe(COUNT - 1)
				expect(gap).toBe(target)
			})
		}
	}

	it('moves nothing when the target is the origin', () => {
		const items = column(COUNT)
		expect(listDisplacement(items, 'y', STEP, 2, { index: 2 }).size).toBe(0)
	})

	it('returns nothing for a zero step', () => {
		expect(listDisplacement(column(3), 'y', 0, 0, { index: 2 }).size).toBe(0)
	})

	it('without a target and without an origin nothing moves', () => {
		expect(listDisplacement(column(3), 'y', STEP, -1, null).size).toBe(0)
	})

	it('a foreign item at the end of the list moves nothing', () => {
		expect(listDisplacement(column(3), 'y', STEP, -1, { index: 3 }).size).toBe(0)
	})

	it('a foreign item at the start moves every item', () => {
		expect(listDisplacement(column(3), 'y', STEP, -1, { index: 0 }).size).toBe(3)
	})

	it('shifts on the main axis only', () => {
		const out = listDisplacement(column(3), 'x', 80, -1, { index: 1 })
		for (const offset of out.values()) expect(offset.y).toBe(0)
		const rows = listDisplacement(column(3), 'y', 80, -1, { index: 1 })
		for (const offset of rows.values()) expect(offset.x).toBe(0)
	})
})

describe('listNavigate edges', () => {
	it('a list of one item cannot move', () => {
		expect(listNavigate(0, true, 1)).toBeNull()
		expect(listNavigate(0, false, 1)).toBeNull()
	})

	it('an empty list cannot move', () => {
		expect(listNavigate(0, true, 0)).toBeNull()
	})
})

const cell = (index: number, x: number, y: number, w = 100, h = 100): ListItem => ({
	id: `i${index}`,
	index,
	rect: rect(x, y, w, h)
})

function gridOf(columns: number, count: number, skip = -1): ListItem[] {
	return Array.from({ length: count }, (_, index) => index)
		.filter((index) => index !== skip)
		.map((index) => cell(index, (index % columns) * 110, Math.floor(index / columns) * 110))
}

describe('gridZones invariants', () => {
	const bounds = rect(0, 0, 340, 340)

	it('every insert index is reachable for a full grid', () => {
		const zones = gridZones(gridOf(3, 6), 'row', bounds, -1)
		expect(new Set(zones.map((z) => z.target.index))).toEqual(new Set([0, 1, 2, 3, 4, 5, 6]))
	})

	it('with a dragged item the indexes run from 0 to count - 1', () => {
		const zones = gridZones(gridOf(3, 6, 2), 'row', bounds, 2)
		expect(new Set(zones.map((z) => z.target.index))).toEqual(new Set([0, 1, 2, 3, 4, 5]))
	})

	it('has no NaN or negative size in any zone', () => {
		for (const flow of ['row', 'column'] as const) {
			for (const zone of gridZones(gridOf(3, 7), flow, bounds, 3)) {
				for (const value of Object.values(zone.rect))
					expect(Number.isFinite(value)).toBe(true)
				expect(zone.rect.width).toBeGreaterThan(0)
				expect(zone.rect.height).toBeGreaterThan(0)
			}
		}
	})

	it('a point in the middle of an item belongs to a zone of that item', () => {
		const items = gridOf(3, 6)
		const zones = gridZones(items, 'row', bounds, -1)
		const point = { x: 110 + 20, y: 110 + 50 }
		const hit = zones.filter(
			(z) =>
				point.x >= z.rect.x &&
				point.x <= z.rect.x + z.rect.width &&
				point.y >= z.rect.y &&
				point.y <= z.rect.y + z.rect.height
		)
		expect(hit.length).toBeGreaterThan(0)
		expect(hit.every((z) => z.target.index === 4)).toBe(true)
	})

	it('items of different heights in one track still group into one row', () => {
		const items = [
			cell(0, 0, 0, 100, 100),
			cell(1, 110, 10, 100, 60),
			cell(2, 220, 0, 100, 120)
		]
		const zones = gridZones(items, 'row', rect(0, 0, 340, 140), -1)
		const xs = zones.map((z) => z.rect.x)
		expect(xs).toEqual([...xs].toSorted((a, b) => a - b))
	})

	it('an empty grid gives one zone at index 0', () => {
		const zones = gridZones([], 'row', bounds, -1)
		expect(zones).toHaveLength(1)
		expect(zones[0]?.target.index).toBe(0)
	})
})

function cells(count: number, columns: number): ListItem[] {
	return Array.from({ length: count }, (_, index) => ({
		id: `g${index}`,
		index,
		rect: rect((index % columns) * 110, Math.floor(index / columns) * 60, 100, 50)
	}))
}

const full = (count: number): ListItem[] => column(count)

describe('cells zones', () => {
	for (const dragged of [-1, 0, 2, COUNT - 1]) {
		it(`tile the list along the axis, dragged ${String(dragged)}`, () => {
			const bounds = rect(0, 0, 100, COUNT * STEP + 100)
			const zones = listCells({
				items: full(COUNT),
				axis: 'y',
				bounds,
				draggedIndex: dragged
			})
			let cursor = zones[0]?.rect.y ?? NaN
			expect(cursor).toBe(0)
			for (const zone of zones) {
				expect(zone.rect.y).toBeCloseTo(cursor, 6)
				expect(zone.rect.height).toBeGreaterThan(0)
				cursor += zone.rect.height
			}
			expect(cursor).toBeCloseTo(bounds.height, 6)
		})

		it(`give each insert index once, dragged ${String(dragged)}`, () => {
			const zones = listCells({
				items: full(COUNT),
				axis: 'y',
				bounds: rect(0, 0, 100, 500),
				draggedIndex: dragged
			})
			const places = dragged === -1 ? COUNT + 1 : COUNT
			expect(zones.map((z) => z.target.index)).toEqual(
				Array.from({ length: places }, (_, i) => i)
			)
		})
	}

	it('a zone covers its whole item', () => {
		const zones = listCells({
			items: full(3),
			axis: 'y',
			bounds: rect(0, 0, 100, 400),
			draggedIndex: 1
		})
		const middle = zones.find((z) => z.target.index === 1)
		expect(middle?.rect.y).toBeLessThanOrEqual(STEP)
		expect((middle?.rect.y ?? 0) + (middle?.rect.height ?? 0)).toBeGreaterThanOrEqual(STEP + 50)
	})

	it('grid gives one zone for each item, and one extra for a foreign drag', () => {
		const bounds = rect(0, 0, 330, 200)
		const own = gridCells({ items: cells(6, 3), flow: 'row', bounds, draggedIndex: 2 })
		expect(own.map((z) => z.target.index)).toEqual([0, 1, 2, 3, 4, 5])
		const foreign = gridCells({
			items: cells(6, 3),
			flow: 'row',
			bounds,
			draggedIndex: -1
		})
		expect(foreign.map((z) => z.target.index)).toEqual([0, 1, 2, 3, 4, 5, 6])
	})

	it('grid zones do not overlap', () => {
		const zones = gridCells({
			items: cells(6, 3),
			flow: 'row',
			bounds: rect(0, 0, 330, 200),
			draggedIndex: 2
		})
		for (const [i, a] of zones.entries()) {
			for (const b of zones.slice(i + 1)) {
				const overlapX =
					a.rect.x < b.rect.x + b.rect.width - 0.001 &&
					b.rect.x < a.rect.x + a.rect.width - 0.001
				const overlapY =
					a.rect.y < b.rect.y + b.rect.height - 0.001 &&
					b.rect.y < a.rect.y + a.rect.height - 0.001
				expect(overlapX && overlapY).toBe(false)
			}
		}
	})
})

describe('geometry is pluggable', () => {
	it('halves skips the dragged item by itself', () => {
		const input = {
			items: full(4),
			axis: 'y' as const,
			bounds: rect(0, 0, 100, 300),
			draggedIndex: 1
		}
		expect(listHalves(input)).toEqual(
			listZones(
				full(4).filter((i) => i.index !== 1),
				'y',
				input.bounds,
				1
			)
		)
		const grid = {
			items: full(4),
			flow: 'row' as const,
			bounds: rect(0, 0, 100, 300),
			draggedIndex: 1
		}
		expect(gridHalves(grid).length).toBeGreaterThan(0)
	})
})

describe('list zones stay inside the bounds', () => {
	const bounds = rect(0, 0, 100, 200)
	const items = column(6).filter((i) => i.rect.y + i.rect.height > 0)
	for (const [name, geometry] of [
		['cells', listCells],
		['halves', listHalves]
	] as const) {
		for (const dragged of [-1, 1]) {
			it(`${name} do not cross the edges when items stick out, dragged ${String(dragged)}`, () => {
				const zones = geometry({ items, axis: 'y', bounds, draggedIndex: dragged })
				expect(zones.length).toBeGreaterThan(0)
				for (const zone of zones) {
					expect(zone.rect.y).toBeGreaterThanOrEqual(bounds.y)
					expect(zone.rect.y + zone.rect.height).toBeLessThanOrEqual(
						bounds.y + bounds.height
					)
				}
			})
		}
	}
})

describe('grid zones stay inside the bounds', () => {
	const bounds = rect(0, 0, 340, 200)
	for (const [name, geometry] of [
		['cells', gridCells],
		['halves', gridHalves]
	] as const) {
		it(`${name} do not cross the edges when cells stick out`, () => {
			const zones = geometry({ items: gridOf(3, 12), flow: 'row', bounds, draggedIndex: -1 })
			expect(zones.length).toBeGreaterThan(0)
			for (const { rect: r } of zones) {
				expect(r.x).toBeGreaterThanOrEqual(bounds.x)
				expect(r.y).toBeGreaterThanOrEqual(bounds.y)
				expect(r.x + r.width).toBeLessThanOrEqual(bounds.x + bounds.width)
				expect(r.y + r.height).toBeLessThanOrEqual(bounds.y + bounds.height)
			}
		})
	}
})
