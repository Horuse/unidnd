import type {
	Direction,
	GridFlow,
	GridGeometry,
	ItemId,
	ListItem,
	ListTarget,
	Placement,
	Rect,
	Size,
	Strategy,
	StrategyContext,
	StrategySession,
	Vector,
	Zone
} from '@unidnd/core'
import { gridCells, listNavigate } from '@unidnd/core'

import type { DomContainer } from '../entities'
import { asDomContainer } from '../entities'
import {
	intersects,
	layoutRect,
	toContentRect,
	toViewportRect,
	toViewportZone,
	visibleBounds
} from '../measure'

export interface GridOptions {
	/** `row` (default): items fill rows. `column`: items fill columns. */
	flow?: GridFlow
	/**
	 * Set it to `false` to lock the order. The items of the grid cannot move inside it, and an item
	 * from another container goes to the end. Any item can still leave the grid. The default is
	 * `true`.
	 */
	sortable?: boolean
	/** Builds the drop zones. Default: `gridCells`. */
	zones?: GridGeometry
}

/**
 * A sortable CSS grid. Items can have different sizes and spans. The strategy lays out a hidden
 * copy of the grid to find where items go. The drop result is the insert index in the list without
 * the dragged item.
 */
export function grid(options: GridOptions = {}): Strategy<ListTarget, ListTarget> {
	return {
		kind: 'grid',
		createSession: (context) =>
			new GridSession(
				context,
				options.flow ?? 'row',
				options.zones ?? gridCells,
				options.sortable === false
			)
	}
}

interface Prediction {
	rects: Map<ItemId, Rect>
	dragged: Rect | null
	height: number
}

interface BoxStyle {
	gridColumn: string
	gridRow: string
	alignSelf: string
	justifySelf: string
	width: number
	minHeight: number
}

const DRAGGED = '\u0000dragged'

class GridSession implements StrategySession<ListTarget, ListTarget> {
	readonly #container: DomContainer
	readonly #context: StrategyContext
	readonly #flow: GridFlow
	readonly #geometry: GridGeometry
	readonly #locked: boolean
	readonly #snapshot: ListItem[]
	readonly #draggedIndex: number
	readonly #styles = new Map<string, BoxStyle>()
	readonly #draggedStyle: BoxStyle | null
	readonly #cache = new Map<number | null, Prediction>()
	readonly #sourceClass: string
	readonly #sourceStyle: string
	readonly #baseHeight: number

	constructor(context: StrategyContext, flow: GridFlow, geometry: GridGeometry, locked: boolean) {
		this.#geometry = geometry
		this.#locked = locked
		this.#context = context
		this.#container = asDomContainer(context.container)
		this.#flow = flow
		const el = this.#container.element
		const items = this.#container.sortedItems()
		this.#snapshot = items.map((i) => ({
			id: i.id,
			index: i.index,
			rect: toContentRect(el, layoutRect(i.element))
		}))
		for (const i of items) this.#styles.set(i.id, readBoxStyle(i.element, i.content))
		this.#draggedIndex = items.find((i) => i.id === context.item.id)?.index ?? -1
		this.#draggedStyle = this.#styles.get(context.item.id) ?? {
			gridColumn: 'auto',
			gridRow: 'auto',
			alignSelf: 'auto',
			justifySelf: 'auto',
			width: context.rect.width,
			minHeight: context.rect.height
		}
		this.#sourceClass = el.className
		this.#sourceStyle = el.getAttribute('style') ?? ''
		this.#baseHeight = this.#measureMirror(this.#snapshot.map((i) => i.id)).height
	}

	origin(): ListTarget | null {
		return this.#draggedIndex === -1 ? null : { index: this.#draggedIndex }
	}

	zones(): readonly Zone<ListTarget>[] {
		const el = this.#container.element
		const bounds = visibleBounds(el)
		if (this.#locked) {
			const target = {
				index: this.#draggedIndex === -1 ? this.#snapshot.length : this.#draggedIndex
			}
			return [toViewportZone(el, this.#container.id, { target, rect: bounds })]
		}
		const items = this.#snapshot.filter((i) => intersects(i.rect, bounds))
		const zones = this.#geometry({
			items,
			flow: this.#flow,
			bounds,
			draggedIndex: this.#draggedIndex
		})
		return zones.map((z) => toViewportZone(el, this.#container.id, z))
	}

	equals(a: ListTarget, b: ListTarget): boolean {
		return a.index === b.index
	}

	placement(target: ListTarget | null): Placement | null {
		const dragged = target ? this.#predict(target.index).dragged : null
		return dragged ? { rect: toViewportRect(this.#container.element, dragged) } : null
	}

	displacement(target: ListTarget | null): ReadonlyMap<ItemId, Vector> {
		const out = new Map<ItemId, Vector>()
		if (!target && !this.#context.isOrigin) return out
		const prediction = this.#predict(target?.index ?? null)
		for (const item of this.#snapshot) {
			if (item.id === this.#context.item.id) continue
			const next = prediction.rects.get(item.id)
			if (!next) continue
			const dx = next.x - item.rect.x
			const dy = next.y - item.rect.y
			if (dx !== 0 || dy !== 0) out.set(item.id, { x: dx, y: dy })
		}
		return out
	}

	growth(target: ListTarget | null): Size | null {
		if (!target && !this.#context.isOrigin) return null
		const height = this.#predict(target?.index ?? null).height
		return height > this.#baseHeight ? { width: 0, height: height - this.#baseHeight } : null
	}

	navigate(current: ListTarget | null, direction: Direction): ListTarget | null {
		if (this.#locked) return this.#draggedIndex === -1 ? { index: this.#snapshot.length } : null
		const count = this.#others().length + 1
		const from = current?.index ?? this.#draggedIndex
		if (direction === 'home') return { index: 0 }
		if (direction === 'end') return { index: count - 1 }
		if (from === -1) return { index: 0 }
		const next = this.#nearest(from, direction)
		if (next !== null) return { index: next }
		const fallback = listNavigate(from, direction === 'down' || direction === 'right', count)
		return fallback === null ? null : { index: fallback }
	}

	/** The arrow keys leave the grid when `navigate` finds no place in it. */
	leavesContainer(direction: Direction): boolean {
		return direction !== 'home' && direction !== 'end'
	}

	result(target: ListTarget): ListTarget {
		return target
	}

	dispose(): void {
		this.#cache.clear()
	}

	#others(): ListItem[] {
		return this.#snapshot.filter((i) => i.id !== this.#context.item.id)
	}

	/** Finds the insert index whose predicted placement is nearest in `direction`. */
	#nearest(from: number, direction: Direction): number | null {
		const here = this.#predict(from).dragged
		if (!here) return null
		const horizontal = direction === 'left' || direction === 'right'
		const forward = direction === 'right' || direction === 'down'
		let best: number | null = null
		let bestScore = Infinity
		const count = this.#others().length + 1
		for (let index = 0; index < count; index++) {
			if (index === from) continue
			const there = this.#predict(index).dragged
			if (!there) continue
			const dMain = horizontal ? there.x - here.x : there.y - here.y
			const dCross = horizontal ? there.y - here.y : there.x - here.x
			if (forward ? dMain <= 0 : dMain >= 0) continue
			if (horizontal && Math.abs(dCross) > here.height / 2) continue
			const score = Math.abs(dMain) * 2 + Math.abs(dCross)
			if (score < bestScore) {
				bestScore = score
				best = index
			}
		}
		return best
	}

	/** `insertAt === null` predicts the layout without the dragged item. */
	#predict(insertAt: number | null): Prediction {
		const hit = this.#cache.get(insertAt)
		if (hit) return hit
		const order = this.#others().map((i) => i.id)
		if (insertAt !== null)
			order.splice(Math.max(0, Math.min(insertAt, order.length)), 0, DRAGGED)
		const result = this.#measureMirror(order)
		this.#cache.set(insertAt, result)
		return result
	}

	#measureMirror(order: string[]): Prediction {
		const source = this.#container.element
		const style = getComputedStyle(source)
		const isGrid = style.display.includes('grid')
		const mirror = document.createElement(source.tagName)
		mirror.className = this.#sourceClass
		mirror.setAttribute('style', this.#sourceStyle)
		Object.assign(mirror.style, {
			position: 'fixed',
			left: '0px',
			top: '0px',
			width: `${source.getBoundingClientRect().width}px`,
			boxSizing: 'border-box',
			height: 'auto',
			minHeight: '0px',
			maxHeight: 'none',
			overflow: 'visible',
			visibility: 'hidden',
			pointerEvents: 'none',
			transform: 'none',
			contain: 'layout style'
		})

		const boxes: [string, HTMLElement][] = []
		for (const id of order) {
			const box = id === DRAGGED ? this.#draggedStyle : this.#styles.get(id)
			if (!box) continue
			const div = document.createElement('div')
			Object.assign(div.style, {
				gridColumn: box.gridColumn,
				gridRow: box.gridRow,
				alignSelf: box.alignSelf,
				justifySelf: box.justifySelf,
				minHeight: `${box.minHeight}px`,
				boxSizing: 'border-box',
				margin: '0'
			})
			if (!isGrid) div.style.width = `${box.width}px`
			mirror.append(div)
			boxes.push([id, div])
		}

		document.body.append(mirror)
		const origin = mirror.getBoundingClientRect()
		const rects = new Map<ItemId, Rect>()
		let dragged: Rect | null = null
		for (const [id, div] of boxes) {
			const r = div.getBoundingClientRect()
			const rect = {
				x: r.left - origin.left,
				y: r.top - origin.top,
				width: r.width,
				height: r.height
			}
			if (id === DRAGGED) dragged = rect
			else rects.set(id, rect)
		}
		const height = origin.height
		mirror.remove()
		return { rects, dragged, height }
	}
}

function readBoxStyle(element: HTMLElement, content: HTMLElement): BoxStyle {
	const style = getComputedStyle(element)
	const r = element.getBoundingClientRect()
	return {
		gridColumn: `${style.gridColumnStart} / ${style.gridColumnEnd}`,
		gridRow: `${style.gridRowStart} / ${style.gridRowEnd}`,
		alignSelf: style.alignSelf,
		justifySelf: style.justifySelf,
		width: r.width,
		minHeight: content.getBoundingClientRect().height || r.height
	}
}
