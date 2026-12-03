import { describe, expect, it } from 'bun:test'

import {
	bottomRow,
	clampCell,
	compactUp,
	type GridCollision,
	type GridItem,
	gridNavigate,
	overlaps,
	resolveGrid
} from '../src/layout/free-grid'

/** A small deterministic generator, so a failure repeats. */
function random(seed: number): () => number {
	let state = seed
	return () => {
		state = (state * 1664525 + 1013904223) % 4294967296
		return state / 4294967296
	}
}

function layout(next: () => number, columns: number): GridItem[] {
	const items: GridItem[] = []
	const count = 2 + Math.floor(next() * 7)
	for (let i = 0; i < count; i++) {
		const w = 1 + Math.floor(next() * Math.min(3, columns))
		const h = 1 + Math.floor(next() * 3)
		const candidate: GridItem = {
			id: `i${String(i)}`,
			col: Math.floor(next() * (columns - w + 1)),
			row: Math.floor(next() * 6),
			w,
			h
		}
		if (!items.some((o) => overlaps(o, candidate))) items.push(candidate)
	}
	return items
}

const byId = (items: GridItem[]) => items.toSorted((x, y) => x.id.localeCompare(y.id))

function noOverlap(items: readonly GridItem[]): boolean {
	return items.every((a, i) => items.slice(i + 1).every((b) => !overlaps(a, b)))
}

const MODES: { collision: GridCollision; compact: boolean }[] = [
	{ collision: 'push', compact: false },
	{ collision: 'push', compact: true },
	{ collision: 'swap', compact: false },
	{ collision: 'swap', compact: true }
]

describe('resolveGrid on random layouts', () => {
	for (const mode of MODES) {
		it(`never overlaps and never loses an item: ${mode.collision}, compact ${String(mode.compact)}`, () => {
			const next = random(7)
			for (let round = 0; round < 300; round++) {
				const columns = 2 + Math.floor(next() * 5)
				const items = layout(next, columns)
				const mover = items[Math.floor(next() * items.length)]
				if (!mover) continue
				const moving = {
					...mover,
					col: Math.floor(next() * columns),
					row: Math.floor(next() * 8)
				}
				const out = resolveGrid(items, moving, { columns, ...mode })
				const label = `round ${String(round)} ${JSON.stringify({ items, moving, columns })}`
				expect(
					out.map((i) => i.id),
					label
				).toEqual(items.map((i) => i.id))
				expect(noOverlap(out), label).toBe(true)
				for (const item of out) {
					expect(item.col, label).toBeGreaterThanOrEqual(0)
					expect(item.row, label).toBeGreaterThanOrEqual(0)
					expect(item.col + item.w, label).toBeLessThanOrEqual(columns)
				}
			}
		})
	}

	it('the moving item lands on the clamped target cell', () => {
		const next = random(11)
		for (let round = 0; round < 200; round++) {
			const columns = 3 + Math.floor(next() * 4)
			const items = layout(next, columns)
			const mover = items[0]
			if (!mover) continue
			const moving = {
				...mover,
				col: Math.floor(next() * 9) - 2,
				row: Math.floor(next() * 6)
			}
			const out = resolveGrid(items, moving, { columns })
			const cell = clampCell(moving, moving.w, columns)
			expect(out.find((i) => i.id === moving.id)).toMatchObject(cell)
		}
	})

	it('keeps item sizes', () => {
		const next = random(3)
		for (let round = 0; round < 100; round++) {
			const items = layout(next, 5)
			const mover = items[0]
			if (!mover) continue
			const out = resolveGrid(
				items,
				{ ...mover, col: 1, row: 1 },
				{ columns: 5, compact: true }
			)
			for (const item of items) {
				expect(out.find((o) => o.id === item.id)).toMatchObject({ w: item.w, h: item.h })
			}
		}
	})

	it('resolving the result again with the same move changes nothing', () => {
		const next = random(19)
		for (let round = 0; round < 150; round++) {
			const columns = 3 + Math.floor(next() * 3)
			const items = layout(next, columns)
			const mover = items[0]
			if (!mover) continue
			const moving = {
				...mover,
				col: Math.floor(next() * columns),
				row: Math.floor(next() * 5)
			}
			const once = resolveGrid(items, moving, { columns, compact: true })
			const placed = once.find((i) => i.id === moving.id) ?? moving
			const twice = resolveGrid(once, placed, { columns, compact: true })
			expect(twice).toEqual(once)
		}
	})

	it('compact never makes the grid taller', () => {
		const next = random(23)
		for (let round = 0; round < 150; round++) {
			const columns = 3 + Math.floor(next() * 3)
			const items = layout(next, columns)
			const mover = items[0]
			if (!mover) continue
			const moving = {
				...mover,
				col: Math.floor(next() * columns),
				row: Math.floor(next() * 5)
			}
			const loose = resolveGrid(items, moving, { columns })
			const tight = resolveGrid(items, moving, { columns, compact: true })
			expect(bottomRow(tight)).toBeLessThanOrEqual(bottomRow(loose))
		}
	})

	it('an item that is wider than the grid is cut to the grid', () => {
		const out = resolveGrid(
			[{ id: 'a', col: 0, row: 0, w: 5, h: 1 }],
			{ id: 'a', col: 2, row: 0, w: 5, h: 1 },
			{ columns: 3 }
		)
		expect(out[0]).toMatchObject({ col: 0 })
	})
})

describe('compactUp', () => {
	it('keeps an already compact layout the same', () => {
		const items: GridItem[] = [
			{ id: 'a', col: 0, row: 0, w: 1, h: 2 },
			{ id: 'b', col: 1, row: 0, w: 1, h: 1 }
		]
		expect(compactUp(items).toSorted((x, y) => x.id.localeCompare(y.id))).toEqual(items)
	})

	it('does not move an item through another one', () => {
		const out = compactUp([
			{ id: 'a', col: 0, row: 0, w: 1, h: 1 },
			{ id: 'b', col: 0, row: 5, w: 1, h: 1 }
		])
		expect(out.find((i) => i.id === 'b')?.row).toBe(1)
	})

	it('is idempotent on random layouts', () => {
		const next = random(5)
		for (let round = 0; round < 100; round++) {
			const once = compactUp(layout(next, 4))
			expect(byId(compactUp(once))).toEqual(byId(once))
		}
	})
})

describe('gridNavigate', () => {
	it('home goes to the first cell and end to the last row', () => {
		expect(gridNavigate({ col: 3, row: 2 }, 'home', 1, 4, 5)).toEqual({ col: 0, row: 0 })
		expect(gridNavigate({ col: 3, row: 2 }, 'end', 1, 4, 5)).toEqual({ col: 0, row: 5 })
	})

	it('a wide item cannot go past the last column that fits it', () => {
		expect(gridNavigate({ col: 2, row: 0 }, 'right', 2, 4, 3)).toEqual({ col: 2, row: 0 })
		expect(gridNavigate({ col: 1, row: 0 }, 'right', 2, 4, 3)).toEqual({ col: 2, row: 0 })
	})

	it('an item wider than the grid stays in column 0', () => {
		expect(gridNavigate({ col: 0, row: 0 }, 'right', 9, 4, 3)).toEqual({ col: 0, row: 0 })
	})

	it('moves one cell in each direction', () => {
		const from = { col: 1, row: 1 }
		expect(gridNavigate(from, 'left', 1, 4, 3)).toEqual({ col: 0, row: 1 })
		expect(gridNavigate(from, 'right', 1, 4, 3)).toEqual({ col: 2, row: 1 })
		expect(gridNavigate(from, 'up', 1, 4, 3)).toEqual({ col: 1, row: 0 })
		expect(gridNavigate(from, 'down', 1, 4, 3)).toEqual({ col: 1, row: 2 })
	})
})
