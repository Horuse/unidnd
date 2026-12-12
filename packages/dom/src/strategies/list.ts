import type {
	Direction,
	IndexPlace,
	ItemId,
	Leave,
	ListGeometry,
	ListItem,
	Placement,
	Rect,
	Size,
	Strategy,
	StrategyContext,
	StrategySession,
	Vector,
	Zone
} from '@unidnd/core'
import { listCells, listDisplacement, listNavigate } from '@unidnd/core'

import type { DomContainer } from '../entities'
import { asDomContainer } from '../entities'
import {
	intersects,
	layoutRect,
	px,
	toContentRect,
	toViewportRect,
	toViewportZone,
	visibleBounds
} from '../measure'

export interface ListOptions {
	/** `vertical` (default) or `horizontal`. */
	direction?: 'vertical' | 'horizontal'
	/**
	 * Total number of items when a virtualizer renders only some of them. With this option the
	 * strategy measures items each time, because the virtualizer can move them.
	 */
	count?: () => number
	/** Builds the drop zones. Default: `listCells`. */
	zones?: ListGeometry
}

/** A sortable list. The drop result is the insert index in the list without the dragged item. */
export function list(options: ListOptions = {}): Strategy<IndexPlace> {
	return {
		kind: 'list',
		virtualized: options.count !== undefined,
		createSession: (context) => new ListSession(context, options)
	}
}

class ListSession implements StrategySession<IndexPlace> {
	readonly #container: DomContainer
	readonly #context: StrategyContext
	readonly #axis: 'x' | 'y'
	readonly #count: (() => number) | undefined
	readonly #geometry: ListGeometry
	readonly #draggedIndex: number
	readonly #step: number
	readonly #mainSize: number

	constructor(context: StrategyContext, options: ListOptions) {
		this.#context = context
		this.#container = asDomContainer(context.container)
		this.#container.requireIndexes('list')
		this.#axis = options.direction === 'horizontal' ? 'x' : 'y'
		this.#count = options.count
		this.#geometry = options.zones ?? listCells
		const own = context.isOrigin ? this.#container.items.get(context.item.id) : undefined
		this.#draggedIndex = own?.index ?? -1
		this.#mainSize = this.#main(context.rect).size
		this.#step = this.#mainSize + this.#gap()
	}

	origin(): IndexPlace | null {
		return this.#draggedIndex === -1 ? null : { index: this.#draggedIndex }
	}

	zones(): readonly Zone<IndexPlace>[] {
		const el = this.#container.element
		const bounds = visibleBounds(el)
		const items = this.#measure().filter((i) => intersects(i.rect, bounds))
		const zones = this.#geometry({
			items,
			axis: this.#axis,
			bounds,
			draggedIndex: this.#draggedIndex
		})
		return zones.map((z) => toViewportZone(el, this.#container.id, z))
	}

	equals(a: IndexPlace, b: IndexPlace): boolean {
		return a.index === b.index
	}

	placement(target: IndexPlace | null): Placement | null {
		if (!target) return null
		const all = this.#measure()
		const others = all.filter((i) => i.id !== this.#context.item.id)
		const shift = this.displacement(target)
		const ref = others[target.index - 1] ?? others[target.index] ?? all[0]
		const crossRect = ref?.rect ?? this.#emptyRect()
		const cross = this.#cross(crossRect)

		let start: number
		if (target.index === 0) {
			start =
				all.length > 0
					? Math.min(...all.map((i) => this.#main(i.rect).start))
					: this.#main(this.#emptyRect()).start
		} else {
			const prev = others[target.index - 1]
			if (prev) {
				const offset = shift.get(prev.id) ?? { x: 0, y: 0 }
				const main = this.#main(prev.rect)
				start =
					main.start +
					(this.#axis === 'y' ? offset.y : offset.x) +
					main.size +
					this.#gap()
			} else {
				const guess = this.#estimateStart(others, target.index)
				if (guess === null) return null
				start = guess
			}
		}

		const rect: Rect =
			this.#axis === 'y'
				? { x: cross.start, y: start, width: cross.size, height: this.#mainSize }
				: { x: start, y: cross.start, width: this.#mainSize, height: cross.size }
		return { rect: toViewportRect(this.#container.element, rect) }
	}

	displacement(target: IndexPlace | null): ReadonlyMap<ItemId, Vector> {
		const items = this.#container.sortedItems().map((i) => ({ id: i.id, index: i.index }))
		return listDisplacement(items, this.#axis, this.#step, this.#draggedIndex, target)
	}

	growth(target: IndexPlace | null): Size | null {
		if (!target || this.#context.isOrigin || this.#count !== undefined) return null
		return this.#axis === 'y'
			? { width: 0, height: this.#step }
			: { width: this.#step, height: 0 }
	}

	navigate(current: IndexPlace | null, direction: Direction): IndexPlace | null {
		const count = this.#total() - (this.#draggedIndex === -1 ? 0 : 1) + 1
		const from = current?.index ?? this.#draggedIndex
		if (direction === 'home') return { index: 0 }
		if (direction === 'end') return { index: count - 1 }
		const forward = this.#axis === 'y' ? direction === 'down' : direction === 'right'
		const backward = this.#axis === 'y' ? direction === 'up' : direction === 'left'
		if (!forward && !backward) return null
		if (from === -1) return { index: forward ? 0 : count - 1 }
		const next = listNavigate(from, forward, count)
		return next === null ? null : { index: next }
	}

	leavesContainer(direction: Direction): boolean {
		if (direction === 'home' || direction === 'end') return false
		const along =
			this.#axis === 'y'
				? direction === 'up' || direction === 'down'
				: direction === 'left' || direction === 'right'
		return !along
	}

	normalize(target: IndexPlace): IndexPlace {
		const last = this.#total() - (this.#draggedIndex === -1 ? 0 : 1)
		return { index: Math.max(0, Math.min(target.index, last)) }
	}

	/** The gap that the dragged item leaves. A slot closes it. */
	leave(): Leave | null {
		const dragged = this.#container.items.get(this.#context.item.id)
		if (!dragged) return null
		return {
			item: dragged.id,
			axis: this.#axis,
			size: this.#mainSize,
			gap: this.#gap(),
			step: this.#step,
			follow: this.#container
				.sortedItems()
				.filter((i) => i.id !== dragged.id && i.index > dragged.index)
				.map((i) => i.id)
		}
	}

	dispose(): void {
		/* Nothing to release. */
	}

	#total(): number {
		return this.#count?.() ?? this.#container.items.size
	}

	#measure(): ListItem[] {
		const el = this.#container.element
		const total = this.#count?.()
		return this.#container
			.sortedItems()
			.filter((i) => total === undefined || (i.index >= 0 && i.index < total))
			.map((i) => ({
				id: i.id,
				index: i.index,
				rect: toContentRect(el, layoutRect(i.element))
			}))
	}

	/**
	 * The start of an item that the virtualizer did not render. It counts from the nearest rendered
	 * item.
	 */
	#estimateStart(rendered: ListItem[], index: number): number | null {
		if (this.#count === undefined) return null
		let anchor: ListItem | undefined
		for (const item of rendered) {
			if (!anchor || Math.abs(item.index - index) < Math.abs(anchor.index - index))
				anchor = item
		}
		if (!anchor) return null
		return this.#main(anchor.rect).start + (index - anchor.index) * this.#step
	}

	/** Space between two items on the main axis. */
	#gap(): number {
		const items = this.#measure()
		for (let i = 0; i + 1 < items.length; i++) {
			const a = items[i]
			const b = items[i + 1]
			if (!a || !b) break
			const ma = this.#main(a.rect)
			return Math.max(0, this.#main(b.rect).start - (ma.start + ma.size))
		}
		const style = getComputedStyle(this.#container.element)
		return px(this.#axis === 'y' ? style.rowGap : style.columnGap)
	}

	#emptyRect(): Rect {
		const el = this.#container.element
		const style = getComputedStyle(el)
		return {
			x: px(style.borderLeftWidth) + px(style.paddingLeft),
			y: px(style.borderTopWidth) + px(style.paddingTop),
			width: el.clientWidth - px(style.paddingLeft) - px(style.paddingRight),
			height: el.clientHeight - px(style.paddingTop) - px(style.paddingBottom)
		}
	}

	#main(r: Rect): { start: number; size: number } {
		return this.#axis === 'y' ? { start: r.y, size: r.height } : { start: r.x, size: r.width }
	}

	#cross(r: Rect): { start: number; size: number } {
		return this.#axis === 'y' ? { start: r.x, size: r.width } : { start: r.y, size: r.height }
	}
}
