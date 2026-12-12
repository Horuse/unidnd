import { afterEach, describe, expect, it } from 'bun:test'

import type { GridItem } from '@unidnd/core'

import { DomContainer } from '../src/entities'
import type { FreeGridOptions } from '../src/strategies/free-grid'
import { freeGrid } from '../src/strategies/free-grid'

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const cell = (id: string, col: number, row: number, w = 1, h = 1): GridItem => ({
	id,
	col,
	row,
	w,
	h
})

function setup(
	items: GridItem[],
	options: Partial<FreeGridOptions<GridItem>> = {},
	draggedId: string | null = 'a',
	style: Partial<CSSStyleDeclaration> = {}
) {
	const strategy = freeGrid({ columns: 4, items: () => items, ...options })
	const element = document.createElement('div')
	element.style.gridAutoRows = '100px'
	Object.assign(element.style, style)
	Object.defineProperty(element, 'clientWidth', { value: 400 })
	element.getBoundingClientRect = () => new DOMRect(50, 70, 400, 400)
	document.body.append(element)
	const container = new DomContainer({ id: 'g', element, strategy })
	const session = strategy.createSession({
		container,
		item: { id: draggedId ?? 'incoming', type: undefined, data: undefined },
		rect: { x: 0, y: 0, width: 100, height: 100 },
		originContainerId: draggedId ? 'g' : 'other',
		isOrigin: draggedId !== null
	})
	return { strategy, session, element }
}

afterEach(() => {
	document.body.innerHTML = ''
})

describe('freeGrid apply and remove', () => {
	const grid = [cell('a', 0, 0), cell('b', 1, 0), cell('c', 0, 1)]

	it('moves an item and keeps the objects of the items that did not move', () => {
		const { strategy } = setup(grid)
		const next = strategy.apply(grid, 'a', { col: 3, row: 3 })
		expect(next.find((i) => i.id === 'a')).toMatchObject({ col: 3, row: 3 })
		expect(next.find((i) => i.id === 'b')).toBe(grid[1])
		expect(next.find((i) => i.id === 'c')).toBe(grid[2])
	})

	it('keeps the extra fields of the items', () => {
		const items = [{ ...cell('a', 0, 0), label: 'A' }]
		const { strategy } = setup(items)
		expect(strategy.apply(items, 'a', { col: 2, row: 0 })[0]).toMatchObject({
			label: 'A',
			col: 2
		})
	})

	it('pushes the item that is in the way', () => {
		const { strategy } = setup(grid)
		const next = strategy.apply(grid, 'a', { col: 1, row: 0 })
		const b = next.find((i) => i.id === 'b')
		expect(b && (b.col !== 1 || b.row !== 0)).toBe(true)
	})

	it('adds an item that is not in the list yet, when it comes with the call', () => {
		const { strategy } = setup(grid)
		const incoming = cell('x', 0, 0)
		const next = strategy.apply(grid, 'x', { col: 3, row: 2 }, incoming)
		expect(next).toHaveLength(4)
		expect(next.find((i) => i.id === 'x')).toMatchObject({ col: 3, row: 2 })
	})

	it('returns a copy of the list for an unknown item', () => {
		const { strategy } = setup(grid)
		const next = strategy.apply(grid, 'zzz', { col: 0, row: 0 })
		expect(next).toEqual(grid)
		expect(next).not.toBe(grid)
	})

	it('with collision none, a drop on a busy cell changes nothing', () => {
		const { strategy } = setup(grid, { collision: 'none' })
		expect(strategy.apply(grid, 'a', { col: 1, row: 0 })).toEqual(grid)
	})

	it('with collision none, a drop on a free cell moves the item', () => {
		const { strategy } = setup(grid, { collision: 'none' })
		expect(
			strategy.apply(grid, 'a', { col: 3, row: 3 }).find((i) => i.id === 'a')
		).toMatchObject({
			col: 3,
			row: 3
		})
	})

	it('swap puts the other item on the old cell', () => {
		const { strategy } = setup(grid, { collision: 'swap' })
		const next = strategy.apply(grid, 'a', { col: 1, row: 0 })
		expect(next.find((i) => i.id === 'b')).toMatchObject({ col: 0, row: 0 })
	})

	it('remove drops the item and leaves the rest where it is', () => {
		const { strategy } = setup(grid)
		const next = strategy.remove(grid, 'a')
		expect(next.map((i) => i.id)).toEqual(['b', 'c'])
		expect(next.find((i) => i.id === 'c')).toMatchObject({ col: 0, row: 1 })
	})

	it('remove closes the hole when compact is on', () => {
		const { strategy } = setup(grid, { compact: true })
		expect(strategy.remove(grid, 'a').find((i) => i.id === 'c')).toMatchObject({ row: 0 })
	})

	it('compact is ignored with collision none', () => {
		const { strategy } = setup(grid, { compact: true, collision: 'none' })
		expect(strategy.remove(grid, 'a').find((i) => i.id === 'c')).toMatchObject({ row: 1 })
	})

	it('the number of columns can change after the strategy is made', () => {
		let columns = 4
		const items = [cell('a', 0, 0, 2, 1)]
		const strategy = freeGrid({ columns: () => columns, items: () => items })
		expect(strategy.apply(items, 'a', { col: 3, row: 0 })[0]?.col).toBe(2)
		columns = 6
		expect(strategy.apply(items, 'a', { col: 3, row: 0 })[0]?.col).toBe(3)
	})
})

describe('freeGrid session, geometry', () => {
	const grid = [cell('a', 0, 0), cell('b', 1, 0)]

	it('the origin is the cell of the dragged item, and null for an incoming item', () => {
		expect(setup(grid).session.origin()).toEqual({ col: 0, row: 0 })
		expect(setup(grid, {}, null).session.origin()).toBeNull()
	})

	it('places an item in viewport coordinates from the container origin', () => {
		const { session } = setup(grid)
		expect(session.placement({ col: 2, row: 1 })?.rect).toEqual({
			x: 50 + 200,
			y: 70 + 100,
			width: 100,
			height: 100
		})
	})

	it('the cell size takes the gaps and the padding into account', () => {
		const { session } = setup(grid, {}, 'a', {
			columnGap: '10px',
			rowGap: '20px',
			paddingLeft: '5px',
			paddingRight: '5px',
			paddingTop: '8px'
		})
		const rect = session.placement({ col: 1, row: 1 })?.rect
		const cellWidth = (390 - 30) / 4
		expect(rect?.width).toBeCloseTo(cellWidth, 6)
		expect(rect?.x).toBeCloseTo(50 + 5 + (cellWidth + 10), 6)
		expect(rect?.y).toBe(70 + 8 + 120)
		expect(rect?.height).toBe(100)
	})

	it('a wide item spans its cells and is kept inside the columns', () => {
		const items = [cell('a', 0, 0, 2, 1)]
		const { session } = setup(items)
		expect(session.placement({ col: 0, row: 0 })?.rect.width).toBe(200)
		expect(session.placement({ col: 3, row: 0 })?.rect.x).toBe(50 + 200)
	})

	it('an incoming item takes its size from sizeOf', () => {
		const { session } = setup(grid, { sizeOf: () => ({ w: 2, h: 3 }) }, null)
		const rect = session.placement({ col: 0, row: 0 })?.rect
		expect([rect?.width, rect?.height]).toEqual([200, 300])
	})

	it('an incoming item is one cell without sizeOf', () => {
		const rect = setup(grid, {}, null).session.placement({ col: 0, row: 0 })?.rect
		expect([rect?.width, rect?.height]).toEqual([100, 100])
	})

	it('has no placement without a target', () => {
		expect(setup(grid).session.placement(null)).toBeNull()
	})

	it('normalize moves a cell inside the grid', () => {
		const { session } = setup([cell('a', 0, 0, 2, 1)])
		expect(session.normalize?.({ col: 9, row: 2 })).toEqual({ col: 2, row: 2 })
		expect(session.normalize?.({ col: -3, row: -1 })).toEqual({ col: 0, row: 0 })
	})

	it('every zone has a place where the wide item fits', () => {
		const { session } = setup([cell('a', 0, 0, 2, 1)])
		const places = session.zones().map((zone) => zone.place)
		expect(places.length).toBeGreaterThan(0)
		for (const place of places) expect(place.col + 2).toBeLessThanOrEqual(4)
	})

	it('equals compares col and row', () => {
		const { session } = setup(grid)
		expect(session.equals({ col: 1, row: 2 }, { col: 1, row: 2 })).toBe(true)
		expect(session.equals({ col: 1, row: 2 }, { col: 2, row: 1 })).toBe(false)
	})
})

describe('freeGrid session, zones', () => {
	const grid = [cell('a', 0, 0), cell('b', 1, 1)]

	it('has a zone for each cell where the item fits, and one empty row below the items', () => {
		const zones = setup(grid).session.zones()
		const targets = zones.map((z) => `${String(z.place.col)}:${String(z.place.row)}`)
		expect(zones).toHaveLength(4 * 3)
		expect(targets).toContain('3:2')
		expect(targets).not.toContain('0:3')
	})

	it('a wide item has fewer columns to start from', () => {
		const zones = setup([cell('a', 0, 0, 3, 1)]).session.zones()
		expect(Math.max(...zones.map((z) => z.place.col))).toBe(1)
	})

	it('the zones stay inside the container', () => {
		for (const zone of setup(grid).session.zones()) {
			expect(zone.rect.x).toBeGreaterThanOrEqual(50)
			expect(zone.rect.y).toBeGreaterThanOrEqual(70)
			expect(zone.rect.x + zone.rect.width).toBeLessThanOrEqual(450)
			expect(zone.rect.y + zone.rect.height).toBeLessThanOrEqual(470)
		}
	})

	it('the zones reach the edges of the container, with no dead area', () => {
		const zones = setup(grid).session.zones()
		const first = zones.find((z) => z.place.col === 0 && z.place.row === 0)
		const last = zones.find((z) => z.place.col === 3 && z.place.row === 2)
		expect(first?.rect.x).toBe(50)
		expect(first?.rect.y).toBe(70)
		expect((last?.rect.x ?? 0) + (last?.rect.width ?? 0)).toBe(450)
		expect((last?.rect.y ?? 0) + (last?.rect.height ?? 0)).toBe(470)
	})

	it('neighbour zones share an edge and do not overlap', () => {
		const zones = setup(grid).session.zones()
		const left = zones.find((z) => z.place.col === 1 && z.place.row === 0)
		const right = zones.find((z) => z.place.col === 2 && z.place.row === 0)
		expect((left?.rect.x ?? 0) + (left?.rect.width ?? 0)).toBe(right?.rect.x ?? -1)
	})

	it('with collision none, a cell that is busy is not a zone', () => {
		const zones = setup([cell('a', 0, 0), cell('b', 1, 0), cell('c', 0, 1)], {
			collision: 'none'
		}).session.zones()
		const targets = zones.map((z) => `${String(z.place.col)}:${String(z.place.row)}`)
		expect(targets).toContain('0:0')
		expect(targets).not.toContain('1:0')
		expect(targets).not.toContain('0:1')
	})
})

describe('freeGrid session, displacement and growth', () => {
	it('moves the item that is in the way by whole cells', () => {
		const { session } = setup([cell('a', 0, 0), cell('b', 1, 0)])
		const out = session.displacement({ col: 1, row: 0 })
		expect(out.get('b')).toBeDefined()
		const offset = out.get('b')
		expect(Math.abs((offset?.x ?? 0) % 100)).toBe(0)
		expect(Math.abs((offset?.y ?? 0) % 100)).toBe(0)
	})

	it('moves nothing when the target is free', () => {
		const { session } = setup([cell('a', 0, 0), cell('b', 1, 0)])
		expect(session.displacement({ col: 3, row: 3 }).size).toBe(0)
	})

	it('does not move the dragged item itself', () => {
		const { session } = setup([cell('a', 0, 0), cell('b', 1, 0)])
		expect(session.displacement({ col: 1, row: 0 }).has('a')).toBe(false)
	})

	it('moves nothing in drop mode, and nothing with collision none', () => {
		const items = [cell('a', 0, 0), cell('b', 1, 0)]
		expect(setup(items, { reflow: 'drop' }).session.displacement({ col: 1, row: 0 }).size).toBe(
			0
		)
		expect(
			setup(items, { collision: 'none' }).session.displacement({ col: 1, row: 0 }).size
		).toBe(0)
	})

	it('has no displacement without a target', () => {
		expect(setup([cell('a', 0, 0)]).session.displacement(null).size).toBe(0)
	})

	it('swap moves the other item to the old cell of the dragged one', () => {
		const { session } = setup([cell('a', 0, 0), cell('b', 3, 2)], { collision: 'swap' })
		expect(session.displacement({ col: 3, row: 2 }).get('b')).toEqual({ x: -300, y: -200 })
	})

	it('the container grows when the layout needs more rows than it has', () => {
		const { session, element } = setup([cell('a', 0, 0), cell('b', 0, 1)])
		Object.defineProperty(element, 'clientHeight', { value: 200 })
		expect(session.growth({ col: 0, row: 4 })).toEqual({ width: 0, height: 300 })
	})

	it('does not grow when the layout fits, or without a target', () => {
		const { session, element } = setup([cell('a', 0, 0)])
		Object.defineProperty(element, 'clientHeight', { value: 400 })
		expect(session.growth({ col: 0, row: 1 })).toBeNull()
		expect(session.growth(null)).toBeNull()
	})
})

describe('freeGrid session, keyboard', () => {
	const grid = [cell('a', 1, 1), cell('b', 3, 3)]

	it('moves one cell, starting from the origin', () => {
		const { session } = setup(grid)
		expect(session.navigate(null, 'right')).toEqual({ col: 2, row: 1 })
		expect(session.navigate({ col: 2, row: 1 }, 'down')).toEqual({ col: 2, row: 2 })
	})

	it('stops at the walls and says so with null', () => {
		const { session } = setup([cell('a', 0, 0), cell('b', 3, 0)])
		expect(session.navigate({ col: 0, row: 0 }, 'left')).toBeNull()
		expect(session.navigate({ col: 0, row: 0 }, 'up')).toBeNull()
	})

	it('Home and End go to the first cell and the last used row', () => {
		const { session } = setup(grid)
		expect(session.navigate({ col: 2, row: 2 }, 'home')).toEqual({ col: 0, row: 0 })
		expect(session.navigate({ col: 2, row: 2 }, 'end')).toEqual({ col: 0, row: 4 })
	})

	it('an incoming item has no start, so it cannot navigate from nothing', () => {
		expect(setup(grid, {}, null).session.navigate(null, 'right')).toBeNull()
	})

	it('a wide item cannot go to a column where it does not fit', () => {
		const { session } = setup([cell('a', 1, 0, 2, 1)])
		expect(session.navigate({ col: 2, row: 0 }, 'right')).toBeNull()
	})
})

describe('freeGrid session, settle mode', () => {
	const items = [cell('a', 0, 0), cell('b', 1, 0)]

	it('keeps the layout of the origin until the pointer rests on a cell', async () => {
		const { session } = setup(items, { reflow: 'settle', hoverDelay: 30 })
		expect(session.displacement({ col: 1, row: 0 }).size).toBe(0)
		await wait(60)
		expect(session.displacement({ col: 1, row: 0 }).size).toBeGreaterThan(0)
		session.dispose()
	})

	it('placement waits too, and then lands on the settled cell', async () => {
		const { session } = setup(items, { reflow: 'settle', hoverDelay: 30 })
		expect(session.placement({ col: 3, row: 3 })).toBeNull()
		await wait(60)
		expect(session.placement({ col: 3, row: 3 })?.rect.x).toBe(50 + 300)
		session.dispose()
	})

	it('the origin cell needs no wait', () => {
		const { session } = setup(items, { reflow: 'settle', hoverDelay: 1000 })
		expect(session.placement({ col: 0, row: 0 })).not.toBeNull()
		session.dispose()
	})

	it('a keyboard move settles at once', () => {
		const { session } = setup(items, { reflow: 'settle', hoverDelay: 1000 })
		const next = session.navigate(null, 'down')
		expect(next).toEqual({ col: 0, row: 1 })
		expect(session.placement({ col: 0, row: 1 })).not.toBeNull()
		session.dispose()
	})

	it('dispose stops a wait that is still running', async () => {
		const { session } = setup(items, { reflow: 'settle', hoverDelay: 30 })
		void session.placement({ col: 3, row: 3 })
		session.dispose()
		await wait(60)
		expect(session.placement({ col: 3, row: 3 })).toBeNull()
	})
})
