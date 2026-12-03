import { describe, expect, it } from 'bun:test'

import {
	compactUp,
	type GridItem,
	gridNavigate,
	isFree,
	overlaps,
	resolveGrid
} from '../src/layout/free-grid'

const item = (id: string, col: number, row: number, w = 1, h = 1): GridItem => ({
	id,
	col,
	row,
	w,
	h
})
const at = (items: GridItem[], id: string) => items.find((i) => i.id === id)

function expectNoOverlaps(items: GridItem[]) {
	items.forEach((a, i) => {
		for (const b of items.slice(i + 1)) expect(overlaps(a, b)).toBe(false)
	})
}

describe('resolveGrid push', () => {
	it('drops on an empty cell and moves nothing', () => {
		const out = resolveGrid([item('a', 0, 0), item('b', 1, 0)], item('a', 3, 2), { columns: 4 })
		expect(at(out, 'a')).toMatchObject({ col: 3, row: 2 })
		expect(at(out, 'b')).toMatchObject({ col: 1, row: 0 })
	})

	it('moves a hit item sideways when its row has space', () => {
		const out = resolveGrid([item('a', 0, 1), item('b', 1, 0)], item('a', 1, 0), { columns: 4 })
		expect(at(out, 'b')?.row).toBe(0)
		expect(at(out, 'b')?.col).not.toBe(1)
		expectNoOverlaps(out)
	})

	it('moves hit items down when the row is full', () => {
		const items = [item('a', 0, 2), item('b', 0, 0), item('c', 1, 0)]
		const out = resolveGrid(items, item('a', 0, 0, 2, 1), { columns: 2 })
		expect(at(out, 'b')?.row).toBeGreaterThan(0)
		expect(at(out, 'c')?.row).toBeGreaterThan(0)
		expectNoOverlaps(out)
	})

	it('clamps the moving item inside the columns', () => {
		const out = resolveGrid([item('a', 0, 0, 2, 1)], item('a', 3, 0, 2, 1), { columns: 4 })
		expect(at(out, 'a')).toMatchObject({ col: 2, row: 0 })
	})

	it('adds an item from another container', () => {
		const out = resolveGrid([item('a', 0, 0)], item('x', 0, 0), { columns: 4 })
		expect(out).toHaveLength(2)
		expectNoOverlaps(out)
	})
})

describe('resolveGrid swap and compact', () => {
	it('swap moves the hit item to the old cell', () => {
		const out = resolveGrid([item('a', 0, 0), item('b', 3, 2)], item('a', 3, 2), {
			columns: 4,
			collision: 'swap'
		})
		expect(at(out, 'b')).toMatchObject({ col: 0, row: 0 })
	})

	it('compact keeps pushed items near the top', () => {
		const items = [
			item('a', 0, 4),
			item('b', 0, 0),
			item('c', 1, 0),
			item('d', 0, 1),
			item('e', 1, 1)
		]
		const out = resolveGrid(items, item('a', 0, 0, 2, 1), { columns: 2, compact: true })
		expect(Math.max(...out.map((i) => i.row + i.h))).toBe(3)
		expectNoOverlaps(out)
	})

	it('compactUp pulls items up', () => {
		const out = compactUp([item('a', 0, 3), item('b', 1, 5, 1, 2), item('c', 1, 0)])
		expect(at(out, 'a')).toMatchObject({ row: 0 })
		expect(at(out, 'b')).toMatchObject({ row: 1 })
	})
})

describe('free grid helpers', () => {
	it('isFree reports occupied cells', () => {
		const others = [item('b', 1, 0, 2, 1)]
		expect(isFree(item('a', 2, 0), others, 4)).toBe(false)
		expect(isFree(item('a', 3, 0), others, 4)).toBe(true)
	})

	it('gridNavigate stays inside the grid', () => {
		expect(gridNavigate({ col: 2, row: 0 }, 'right', 2, 4, 3)).toEqual({ col: 2, row: 0 })
		expect(gridNavigate({ col: 0, row: 0 }, 'up', 1, 4, 3)).toEqual({ col: 0, row: 0 })
		expect(gridNavigate({ col: 1, row: 1 }, 'end', 1, 4, 3)).toEqual({ col: 0, row: 3 })
	})
})
