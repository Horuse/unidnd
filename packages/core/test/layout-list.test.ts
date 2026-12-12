import { describe, expect, it } from 'bun:test'

import { rect } from '../src/geometry'
import {
	indexOf,
	listCells,
	listDisplacement,
	listHalves,
	type ListItem,
	listNavigate,
	listZones
} from '../src/layout/list'

const items: ListItem[] = [0, 1, 2].map((index) => ({
	id: `i${index}`,
	index,
	rect: rect(0, index * 60, 100, 50)
}))
const bounds = rect(0, 0, 100, 400)

describe('listZones', () => {
	it('gives an empty list one zone at index 0', () => {
		const zones = listZones([], 'y', rect(0, 0, 100, 0), -1)
		expect(zones).toHaveLength(1)
		expect(zones[0]?.place.index).toBe(0)
		expect(zones[0]?.rect.height).toBe(20)
	})

	it('covers before-first and after each item', () => {
		const zones = listZones(items, 'y', bounds, -1)
		expect(zones.map((z) => z.place.index)).toEqual([0, 1, 2, 3])
		expect(zones[0]?.rect).toEqual(rect(0, 0, 100, 25))
		expect(zones[1]?.rect).toEqual(rect(0, 25, 100, 60))
		expect(zones[3]?.rect.y).toBe(145)
		expect((zones[3]?.rect.y ?? 0) + (zones[3]?.rect.height ?? 0)).toBe(400)
	})

	it('removes the dragged item from the insert indexes', () => {
		const without = items.filter((i) => i.index !== 1)
		const zones = listZones(without, 'y', bounds, 1)
		expect(zones.map((z) => z.place.index)).toEqual([0, 1, 2])
	})

	it('uses x for horizontal lists', () => {
		const row: ListItem[] = items.map(({ id, index }) => ({
			id,
			index,
			rect: rect(index * 60, 0, 50, 40)
		}))
		const zones = listZones(row, 'x', rect(0, 0, 400, 40), -1)
		expect(zones[1]?.rect).toEqual(rect(25, 0, 60, 40))
	})
})

describe('listDisplacement', () => {
	const ids = [0, 1, 2, 3].map((index) => ({ id: `i${index}`, index }))

	it('closes the gap when the drag leaves the origin', () => {
		const out = listDisplacement(ids, 'y', 60, 1, null)
		expect([...out.keys()]).toEqual(['i2', 'i3'])
		expect(out.get('i2')).toEqual({ x: 0, y: -60 })
	})

	it('moves items forward when the drag goes up', () => {
		const out = listDisplacement(ids, 'y', 60, 3, { index: 1 })
		expect([...out.keys()]).toEqual(['i1', 'i2'])
		expect(out.get('i1')).toEqual({ x: 0, y: 60 })
	})

	it('moves items back when the drag goes down', () => {
		const out = listDisplacement(ids, 'y', 60, 0, { index: 2 })
		expect([...out.keys()]).toEqual(['i1', 'i2'])
		expect(out.get('i1')).toEqual({ x: 0, y: -60 })
	})

	it('opens a gap for an item from another container', () => {
		const out = listDisplacement(ids, 'x', 80, -1, { index: 2 })
		expect([...out.keys()]).toEqual(['i2', 'i3'])
		expect(out.get('i3')).toEqual({ x: 80, y: 0 })
	})

	it('listNavigate stays inside the range', () => {
		expect(listNavigate(0, false, 3)).toBeNull()
		expect(listNavigate(1, true, 3)).toBe(2)
		expect(listNavigate(2, true, 3)).toBeNull()
	})
})

const zoneAt = (zones: ReturnType<typeof listCells>, y: number) =>
	zones.find((z) => y >= z.rect.y && y < z.rect.y + z.rect.height)?.place.index

describe('a drag from another container', () => {
	const foreign = [0, 1, 2].map((index) => ({
		id: `i${index}`,
		index,
		rect: { x: 0, y: index * 60, width: 100, height: 50 }
	}))
	const area = { x: 0, y: 0, width: 100, height: 400 }
	it('cells insert before the item under the pointer, also on its lower half', () => {
		const zones = listCells({ items: foreign, axis: 'y', bounds: area, draggedIndex: -1 })
		expect(zoneAt(zones, 70)).toBe(1)
		expect(zoneAt(zones, 100)).toBe(1)
	})

	it('halves insert after the item when the pointer is on its lower half', () => {
		const zones = listHalves({ items: foreign, axis: 'y', bounds: area, draggedIndex: -1 })
		expect(zoneAt(zones, 70)).toBe(1)
		expect(zoneAt(zones, 100)).toBe(2)
	})

	it('both geometries have a zone after the last item', () => {
		for (const geometry of [listCells, listHalves]) {
			const zones = geometry({ items: foreign, axis: 'y', bounds: area, draggedIndex: -1 })
			expect(zoneAt(zones, 300)).toBe(3)
		}
	})
})

describe('indexOf', () => {
	it('reads the index of a list or grid place', () => {
		expect(indexOf({ place: { index: 3 } })).toBe(3)
	})

	it('gives null for a place without an index', () => {
		expect(indexOf({ place: { col: 1, row: 2 } })).toBeNull()
		expect(indexOf({ place: true })).toBeNull()
		expect(indexOf({ place: null })).toBeNull()
		expect(indexOf({ place: { index: '1' } })).toBeNull()
	})
})
