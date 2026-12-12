import type { Rect } from '../geometry'
import type { GridGeometry, IndexPlace, ListItem, ListZone } from './list'

/** `row`: items fill left to right, then wrap. `column`: items fill top to bottom, then wrap. */
export type GridFlow = 'row' | 'column'

interface GridCell {
	item: ListItem
	isLast: boolean
	/** Main axis: start, middle and end of the cell. The cell reaches the middle of each gap. */
	m0: number
	mMid: number
	m1: number
	/** Cross axis: start and end of the cell. */
	s0: number
	s1: number
}

/**
 * Puts items into tracks (rows for `row` flow) and gives each item a cell. A cell reaches the
 * middle of the gap to its neighbours. Items can have different sizes. `items` must be sorted by
 * index.
 */
function gridCellsOf(items: readonly ListItem[], flow: GridFlow, bounds: Rect): GridCell[] {
	const ax = flow === 'row' ? rowAxis : columnAxis
	const tracks = groupTracks(items, ax)
	const cells: GridCell[] = []
	const boundsSecStart = ax.secStart(bounds)
	const boundsSecEnd = boundsSecStart + ax.secSize(bounds)
	const boundsMainStart = ax.mainStart(bounds)
	const boundsMainEnd = boundsMainStart + ax.mainSize(bounds)

	tracks.forEach((track, t) => {
		const prev = tracks[t - 1]
		const next = tracks[t + 1]
		const trackStart = Math.min(...track.map((i) => ax.secStart(i.rect)))
		const trackEnd = Math.max(...track.map((i) => secEnd(ax, i.rect)))
		const prevEnd = prev ? Math.max(...prev.map((i) => secEnd(ax, i.rect))) : null
		const nextStart = next ? Math.min(...next.map((i) => ax.secStart(i.rect))) : null

		track.forEach((item, i) => {
			const ownStart = ax.secStart(item.rect)
			const ownEnd = secEnd(ax, item.rect)
			const s0 =
				prevEnd === null
					? ax.secStart(bounds)
					: prevEnd <= trackStart
						? Math.min(ownStart, (prevEnd + trackStart) / 2)
						: ownStart
			const s1 =
				nextStart === null
					? boundsSecEnd
					: nextStart >= trackEnd
						? Math.max(ownEnd, (trackEnd + nextStart) / 2)
						: ownEnd

			const mStart = ax.mainStart(item.rect)
			const mSize = ax.mainSize(item.rect)
			const before = track[i - 1]
			const after = track[i + 1]
			const m0 = Math.max(
				boundsMainStart,
				before
					? (ax.mainStart(before.rect) + ax.mainSize(before.rect) + mStart) / 2
					: boundsMainStart
			)
			const m1 = Math.min(
				boundsMainEnd,
				after ? (mStart + mSize + ax.mainStart(after.rect)) / 2 : boundsMainEnd
			)
			const c0 = Math.max(boundsSecStart, s0)
			const c1 = Math.min(boundsSecEnd, s1)
			if (m1 <= m0 || c1 <= c0) return
			cells.push({
				item,
				isLast: t === tracks.length - 1 && i === track.length - 1,
				m0,
				mMid: Math.min(m1, Math.max(m0, mStart + mSize / 2)),
				m1,
				s0: c0,
				s1: c1
			})
		})
	})
	return cells
}

function emptyGrid(bounds: Rect): ListZone[] {
	return [{ place: { index: 0 }, rect: { ...bounds, height: Math.max(bounds.height, 20) } }]
}

/**
 * Builds drop zones for a sortable grid. Each item gives two halves: "before me" and "after me".
 * `items` must be sorted by index and must not contain the dragged item.
 */
export function gridZones(
	items: readonly ListItem[],
	flow: GridFlow,
	bounds: Rect,
	draggedIndex: number
): ListZone[] {
	if (items.length === 0) return emptyGrid(bounds)
	const ax = flow === 'row' ? rowAxis : columnAxis
	const insertIndex = (item: ListItem) =>
		draggedIndex !== -1 && item.index > draggedIndex ? item.index - 1 : item.index
	return gridCellsOf(items, flow, bounds).flatMap((c) => {
		const index = insertIndex(c.item)
		return [
			zone(ax, { index }, c.m0, c.mMid, c.s0, c.s1),
			zone(ax, { index: index + 1 }, c.mMid, c.m1, c.s0, c.s1)
		]
	})
}

interface GridAxis {
	mainStart(r: Rect): number
	mainSize(r: Rect): number
	secStart(r: Rect): number
	secSize(r: Rect): number
	rect(mainStart: number, mainEnd: number, secStart: number, secEnd: number): Rect
}

const rowAxis: GridAxis = {
	mainStart: (r) => r.x,
	mainSize: (r) => r.width,
	secStart: (r) => r.y,
	secSize: (r) => r.height,
	rect: (m0, m1, s0, s1) => ({ x: m0, y: s0, width: m1 - m0, height: s1 - s0 })
}

const columnAxis: GridAxis = {
	mainStart: (r) => r.y,
	mainSize: (r) => r.height,
	secStart: (r) => r.x,
	secSize: (r) => r.width,
	rect: (m0, m1, s0, s1) => ({ x: s0, y: m0, width: s1 - s0, height: m1 - m0 })
}

function secEnd(ax: GridAxis, r: Rect): number {
	return ax.secStart(r) + ax.secSize(r)
}

function zone(
	ax: GridAxis,
	target: IndexPlace,
	m0: number,
	m1: number,
	s0: number,
	s1: number
): ListZone {
	return { place: target, rect: ax.rect(m0, m1, s0, s1) }
}

function groupTracks(items: readonly ListItem[], ax: GridAxis): ListItem[][] {
	const tracks: ListItem[][] = []
	let current: ListItem[] = []
	let start = 0
	for (const item of items) {
		const s = ax.secStart(item.rect)
		if (current.length > 0 && Math.abs(s - start) < ax.secSize(item.rect) * 0.5) {
			current.push(item)
			continue
		}
		if (current.length > 0) tracks.push(current)
		current = [item]
		start = s
	}
	if (current.length > 0) tracks.push(current)
	return tracks
}

/** Two zones for each item: before it and after it. */
export const gridHalves: GridGeometry = ({ items, flow, bounds, draggedIndex }) =>
	gridZones(
		items.filter((i) => i.index !== draggedIndex),
		flow,
		bounds,
		draggedIndex
	)

/** One zone for each item. A foreign drag also gets a zone after the last item. */
export const gridCells: GridGeometry = ({ items, flow, bounds, draggedIndex }) => {
	if (items.length === 0) return emptyGrid(bounds)
	const ax = flow === 'row' ? rowAxis : columnAxis
	return gridCellsOf(items, flow, bounds).flatMap((c) => {
		const { index } = c.item
		if (draggedIndex === -1 && c.isLast) {
			return [
				zone(ax, { index }, c.m0, c.mMid, c.s0, c.s1),
				zone(ax, { index: index + 1 }, c.mMid, c.m1, c.s0, c.s1)
			]
		}
		return [zone(ax, { index }, c.m0, c.m1, c.s0, c.s1)]
	})
}
