import type { Direction, ItemId } from '../types'

/** An item that owns a block of cells. `col` and `row` start at 0. */
export interface GridItem {
	id: ItemId
	col: number
	row: number
	w: number
	h: number
}

export interface Cell {
	col: number
	row: number
}

/**
 * What items under the dragged item do:
 *
 * - `push`: they move sideways in their row, or down when the row has no space.
 * - `swap`: they move to the old cell of the dragged item. If they do not fit, `push` applies.
 * - `none`: they do not move. Occupied cells are not drop targets.
 */
export type GridCollision = 'push' | 'swap' | 'none'

export interface ResolveOptions {
	columns: number
	collision?: GridCollision
	/** Moves all items up into free space after the move. */
	compact?: boolean
}

export function overlaps(a: GridItem, b: GridItem): boolean {
	return a.col < b.col + b.w && b.col < a.col + a.w && a.row < b.row + b.h && b.row < a.row + a.h
}

/** Keeps an item of width `w` inside the columns and above row 0. */
export function clampCell(cell: Cell, w: number, columns: number): Cell {
	return {
		col: Math.max(0, Math.min(cell.col, columns - Math.min(w, columns))),
		row: Math.max(0, cell.row)
	}
}

/** Returns `true` when `item` overlaps no item in `others`. */
export function isFree(item: GridItem, others: readonly GridItem[], columns: number): boolean {
	const placed = { ...item, ...clampCell(item, item.w, columns) }
	return !collidesAny(placed, others)
}

/** Row after the last occupied row. */
export function bottomRow(items: readonly GridItem[]): number {
	let max = 0
	for (const item of items) max = Math.max(max, item.row + item.h)
	return max
}

/**
 * Puts `moving` at its cell and moves each item that is in the way. Positions always come from
 * `items`, so the result does not change while the pointer stays on the same cell. When `moving` is
 * not in `items`, the result adds it at the end.
 */
export function resolveGrid(
	items: readonly GridItem[],
	moving: GridItem,
	options: ResolveOptions
): GridItem[] {
	const { columns, collision = 'push', compact = false } = options
	const target = { ...moving, ...clampCell(moving, moving.w, columns) }
	const placed: GridItem[] = [target]
	let rest = items
		.filter((i) => i.id !== moving.id)
		.toSorted((a, b) => a.row - b.row || a.col - b.col)

	const origin = items.find((i) => i.id === moving.id)
	if (collision === 'swap' && origin) {
		const hit = rest.filter((i) => overlaps(i, target))
		const keep = rest.filter((i) => !overlaps(i, target))
		const swapped: GridItem[] = []
		for (const item of hit) {
			const candidate = {
				...item,
				col: item.col - target.col + origin.col,
				row: item.row - target.row + origin.row
			}
			if (
				fits(candidate, columns) &&
				!collidesAny(candidate, [...placed, ...keep, ...swapped])
			) {
				swapped.push(candidate)
			}
		}
		const ids = new Set(swapped.map((i) => i.id))
		placed.push(...swapped)
		rest = rest.filter((i) => !ids.has(i.id))
	}

	rest.forEach((item, i) => {
		if (fits(item, columns) && !collidesAny(item, placed)) {
			placed.push(item)
			return
		}
		const pending = rest.slice(i + 1)
		const spot =
			findSpot(item, columns, [...placed, ...pending]) ?? findSpot(item, columns, placed)
		placed.push(spot ?? item)
	})

	const byId = new Map((compact ? compactUp(placed) : placed).map((p) => [p.id, p]))
	const out = items.map((i) => byId.get(i.id) ?? i)
	if (!origin) out.push(byId.get(moving.id) ?? target)
	return out
}

/** Moves each item up while the cell above is free. Top rows move first. */
export function compactUp(items: readonly GridItem[]): GridItem[] {
	const sorted = items.toSorted((a, b) => a.row - b.row || a.col - b.col)
	const done: GridItem[] = []
	for (const item of sorted) {
		let next = { ...item }
		while (next.row > 0) {
			const up = { ...next, row: next.row - 1 }
			if (collidesAny(up, done)) break
			next = up
		}
		done.push(next)
	}
	return done
}

/** Next cell for a keyboard move. `lastRow` is the lowest row that the item can use. */
export function gridNavigate(
	current: Cell,
	direction: Direction,
	w: number,
	columns: number,
	lastRow: number
): Cell {
	let { col, row } = current
	if (direction === 'left') col -= 1
	else if (direction === 'right') col += 1
	else if (direction === 'up') row -= 1
	else if (direction === 'down') row += 1
	else if (direction === 'home') {
		col = 0
		row = 0
	} else {
		col = 0
		row = lastRow
	}
	return {
		col: Math.max(0, Math.min(col, columns - Math.min(w, columns))),
		row: Math.max(0, Math.min(row, lastRow))
	}
}

function fits(item: GridItem, columns: number): boolean {
	return item.col >= 0 && item.row >= 0 && item.col + item.w <= columns
}

function collidesAny(item: GridItem, others: readonly GridItem[]): boolean {
	for (const o of others) if (o.id !== item.id && overlaps(item, o)) return true
	return false
}

function findSpot(item: GridItem, columns: number, blockers: readonly GridItem[]): GridItem | null {
	const maxCol = columns - Math.min(item.w, columns)
	const cols: number[] = []
	if (item.col <= maxCol) cols.push(item.col)
	for (let d = 1; d <= columns; d++) {
		const right = item.col + d
		const left = item.col - d
		if (right >= 0 && right <= maxCol) cols.push(right)
		if (left >= 0 && left <= maxCol) cols.push(left)
	}
	if (cols.length === 0) cols.push(Math.max(0, maxCol))

	const rowLimit = item.row + blockers.reduce((s, b) => s + b.h, 0) + item.h + 1
	for (let row = item.row; row <= rowLimit; row++) {
		for (const col of cols) {
			const candidate = { ...item, col, row }
			if (!collidesAny(candidate, blockers)) return candidate
		}
	}
	return null
}
