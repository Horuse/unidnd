import type { Point, Rect, Vector } from '../geometry'
import type { ItemId } from '../types'
import type { GridFlow } from './grid'

export type Axis = 'x' | 'y'

/** An item of a list with its rect in container content space. */
export interface ListItem {
	id: ItemId
	index: number
	rect: Rect
}

/** A list drop target. `index` is the insert index in the list without the dragged item. */
export interface IndexPlace {
	index: number
}

/** The index of a `list` or `grid` place, or `null` for another kind of place. */
export function indexOf(side: { readonly place: unknown }): number | null {
	const { place } = side
	if (typeof place !== 'object' || place === null || !('index' in place)) return null
	return typeof place.index === 'number' ? place.index : null
}

export interface ListZone {
	place: IndexPlace
	rect: Rect
	/** Hit test in content space. Without it, a zone is its `rect`. */
	contains?: (point: Point) => boolean
	/** SVG path data of the shape, relative to the top-left corner of `rect`. For overlays. */
	path?: string
}

/** Input of a zone geometry. `items` has all visible items, with the dragged one, sorted by index. */
export interface ZoneInput {
	items: readonly ListItem[]
	/** Index of the dragged item, or -1 when it comes from another container. */
	draggedIndex: number
	/** The container area in content space. */
	bounds: Rect
}

export interface ListZoneInput extends ZoneInput {
	axis: Axis
}

export interface GridZoneInput extends ZoneInput {
	flow: GridFlow
}

/** Builds the drop zones of a list. A custom function can use any shape. */
export type ListGeometry = (input: ListZoneInput) => ListZone[]

/** Builds the drop zones of a grid. A custom function can use any shape. */
export type GridGeometry = (input: GridZoneInput) => ListZone[]

/**
 * Builds drop zones for a list. Each item gives two halves: "before me" and "after me". `items`
 * must be sorted by index and must not contain the dragged item. `bounds` is the container area in
 * content space. `draggedIndex` is the index of the dragged item in the full list, or -1.
 */
export function listZones(
	items: readonly ListItem[],
	axis: Axis,
	bounds: Rect,
	draggedIndex: number
): ListZone[] {
	if (items.length === 0)
		return [{ place: { index: 0 }, rect: { ...bounds, ...minSize(bounds) } }]

	const main = axis === 'y' ? mainY : mainX
	const insertIndex = (item: ListItem) =>
		draggedIndex !== -1 && item.index > draggedIndex ? item.index - 1 : item.index
	const zones: ListZone[] = []
	const boundsStart = main.start(bounds)
	const boundsEnd = boundsStart + main.size(bounds)
	const add = (index: number, from: number, to: number) => {
		const lo = Math.max(from, boundsStart)
		const hi = Math.min(to, boundsEnd)
		if (hi > lo) zones.push({ place: { index }, rect: main.make(bounds, lo, hi - lo) })
	}

	items.forEach((item, i) => {
		const start = main.start(item.rect)
		const half = main.size(item.rect) / 2
		const before = insertIndex(item)

		if (i === 0) add(before, boundsStart, Math.max(boundsStart, start + half))

		const next = items[i + 1]
		const zoneStart = start + half
		const zoneEnd = next ? main.start(next.rect) + main.size(next.rect) / 2 : boundsEnd
		add(before + 1, zoneStart, zoneEnd)
	})
	return zones
}

/** One zone for each item. A foreign drag also gets a zone after the last item. */
export const listCells: ListGeometry = ({ items, axis, bounds, draggedIndex }) => {
	if (items.length === 0) return listZones([], axis, bounds, -1)
	return cellZones(items, axis, bounds, draggedIndex)
}

/** Two zones for each item: before it and after it. */
export const listHalves: ListGeometry = ({ items, axis, bounds, draggedIndex }) =>
	listZones(
		items.filter((i) => i.index !== draggedIndex),
		axis,
		bounds,
		draggedIndex
	)

function cellZones(
	items: readonly ListItem[],
	axis: Axis,
	bounds: Rect,
	draggedIndex: number
): ListZone[] {
	const main = axis === 'y' ? mainY : mainX
	const boundsStart = main.start(bounds)
	const boundsEnd = boundsStart + main.size(bounds)
	const zones: ListZone[] = []
	const add = (index: number, from: number, to: number) => {
		const lo = Math.max(from, boundsStart)
		const hi = Math.min(to, boundsEnd)
		if (hi > lo) zones.push({ place: { index }, rect: main.make(bounds, lo, hi - lo) })
	}
	items.forEach((item, i) => {
		const start = main.start(item.rect)
		const end = start + main.size(item.rect)
		const prev = items[i - 1]
		const next = items[i + 1]
		const from = prev ? (main.start(prev.rect) + main.size(prev.rect) + start) / 2 : boundsStart
		const to = next ? (end + main.start(next.rect)) / 2 : boundsEnd
		if (!next && draggedIndex === -1) {
			const middle = (start + end) / 2
			add(item.index, from, middle)
			add(item.index + 1, middle, to)
			return
		}
		add(item.index, from, to)
	})
	return zones
}

/**
 * Returns the offset of each item that moves to make room for `target`. Every moved item shifts by
 * `step` (the size of the dragged slot) on `axis`. `target === null` closes the gap in the origin
 * list.
 */
export function listDisplacement(
	items: readonly Pick<ListItem, 'id' | 'index'>[],
	axis: Axis,
	step: number,
	draggedIndex: number,
	target: IndexPlace | null
): Map<ItemId, Vector> {
	const out = new Map<ItemId, Vector>()
	if (step === 0) return out
	const shift = (id: ItemId, amount: number) => {
		out.set(id, axis === 'y' ? { x: 0, y: amount } : { x: amount, y: 0 })
	}

	if (!target) {
		if (draggedIndex === -1) return out
		for (const item of items) if (item.index > draggedIndex) shift(item.id, -step)
		return out
	}

	if (draggedIndex === -1) {
		for (const item of items) if (item.index >= target.index) shift(item.id, step)
		return out
	}

	const full = target.index <= draggedIndex ? target.index : target.index + 1
	for (const item of items) {
		if (item.index === draggedIndex) continue
		if (full < draggedIndex && item.index >= full && item.index < draggedIndex)
			shift(item.id, step)
		if (full > draggedIndex && item.index > draggedIndex && item.index < full)
			shift(item.id, -step)
	}
	return out
}

/** Next list target for a keyboard move. `count` is the number of insert places. */
export function listNavigate(current: number, forward: boolean, count: number): number | null {
	const next = forward ? current + 1 : current - 1
	return next < 0 || next >= count ? null : next
}

const MIN_ZONE = 20

function minSize(bounds: Rect): Pick<Rect, 'height'> {
	return { height: Math.max(bounds.height, MIN_ZONE) }
}

interface MainAxis {
	start(r: Rect): number
	size(r: Rect): number
	make(bounds: Rect, start: number, size: number): Rect
}

const mainY: MainAxis = {
	start: (r) => r.y,
	size: (r) => r.height,
	make: (b, start, size) => ({ x: b.x, y: start, width: b.width, height: size })
}

const mainX: MainAxis = {
	start: (r) => r.x,
	size: (r) => r.width,
	make: (b, start, size) => ({ x: start, y: b.y, width: size, height: b.height })
}
