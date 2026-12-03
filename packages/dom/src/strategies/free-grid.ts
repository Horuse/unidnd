import type {
	Cell,
	Direction,
	GridCollision,
	GridItem,
	ItemId,
	Placement,
	Rect,
	Signal,
	Size,
	Strategy,
	StrategyContext,
	StrategySession,
	Vector,
	Zone
} from '@unidnd/core'
import {
	bottomRow,
	clampCell,
	compactUp,
	gridNavigate,
	isFree,
	resolveGrid,
	signal
} from '@unidnd/core'

import type { DomContainer } from '../entities'
import { asDomContainer } from '../entities'
import { px, toViewportRect, viewportRect } from '../measure'

export interface FreeGridOptions<T extends GridItem> {
	/** Number of columns. It must match `grid-template-columns`. A function allows breakpoints. */
	columns: number | (() => number)
	/** The current layout. The strategy reads it when a drag starts. */
	items: () => readonly T[]
	/** Size of an item from another container. The default is 1×1. */
	sizeOf?: (
		id: ItemId,
		data: Readonly<Record<string, unknown>> | undefined
	) => { w: number; h: number }
	/** What items under the dragged item do. The default is `push`. */
	collision?: GridCollision
	/**
	 * When other items move during a drag:
	 *
	 * - `live` (default): when the pointer enters a cell.
	 * - `settle`: when the pointer stays on a cell for `hoverDelay` ms.
	 * - `drop`: only after the drop.
	 */
	reflow?: 'live' | 'settle' | 'drop'
	/** Time in ms for `reflow: 'settle'`. The default is 250. */
	hoverDelay?: number
	/** Moves items up into free space after each move. Not used with `collision: 'none'`. */
	compact?: boolean
}

export interface FreeGridStrategy<T extends GridItem> extends Strategy<Cell, Cell> {
	/**
	 * Returns a new layout with `id` at `cell`. Give `incoming` when the item comes from another
	 * container.
	 */
	apply(items: readonly T[], id: ItemId, cell: Cell, incoming?: T): T[]
	/** Returns a new layout without `id`. With `compact`, the other items move up. */
	remove(items: readonly T[], id: ItemId): T[]
}

/**
 * Items own blocks of cells on a grid with a fixed number of columns. The container must be a CSS
 * grid with equal columns and a fixed `grid-auto-rows`. The drop result is the cell of the top-left
 * corner of the item.
 */
export function freeGrid<T extends GridItem>(options: FreeGridOptions<T>): FreeGridStrategy<T> {
	const columns = () => {
		const c = typeof options.columns === 'function' ? options.columns() : options.columns
		return Math.max(1, Math.floor(c))
	}
	const collision = options.collision ?? 'push'
	const compact = (options.compact ?? false) && collision !== 'none'
	const resolveOptions = () => ({ columns: columns(), collision, compact })

	return {
		kind: 'free-grid',
		keyboardAcross: false,
		createSession: (context) => new FreeGridSession(context, options, columns, resolveOptions),
		apply(items, id, cell, incoming) {
			const existing = items.find((i) => i.id === id) ?? incoming
			if (!existing) return [...items]
			const list = items.some((i) => i.id === id) ? [...items] : [...items, existing]
			const moving = { ...existing, ...cell }
			if (
				collision === 'none' &&
				!isFree(
					moving,
					list.filter((i) => i.id !== id),
					columns()
				)
			) {
				return [...items]
			}
			return merge(list, resolveGrid(list, moving, resolveOptions()))
		},
		remove(items, id) {
			const rest = items.filter((i) => i.id !== id)
			return compact ? merge(rest, compactUp(rest)) : rest
		}
	}
}

function merge<T extends GridItem>(items: readonly T[], layout: readonly GridItem[]): T[] {
	const byId = new Map(layout.map((l) => [l.id, l]))
	return items.map((i) => {
		const l = byId.get(i.id)
		return l && (l.col !== i.col || l.row !== i.row) ? { ...i, col: l.col, row: l.row } : i
	})
}

interface Metrics {
	originX: number
	originY: number
	pitchX: number
	pitchY: number
	colGap: number
	rowGap: number
}

class FreeGridSession<T extends GridItem> implements StrategySession<Cell, Cell> {
	readonly #container: DomContainer
	readonly #context: StrategyContext
	readonly #options: FreeGridOptions<T>
	readonly #columns: () => number
	readonly #resolveOptions: () => { columns: number; collision: GridCollision; compact: boolean }
	readonly #items: GridItem[]
	readonly #size: { w: number; h: number }
	readonly #metrics: Signal<Metrics>
	readonly #cache = new Map<string, GridItem[]>()
	readonly #settled: Signal<Cell | null> = signal(null)
	readonly #observer: ResizeObserver | null
	#timer: ReturnType<typeof setTimeout> | null = null
	#pending: string | null = null

	constructor(
		context: StrategyContext,
		options: FreeGridOptions<T>,
		columns: () => number,
		resolveOptions: () => { columns: number; collision: GridCollision; compact: boolean }
	) {
		this.#context = context
		this.#container = asDomContainer(context.container)
		this.#options = options
		this.#columns = columns
		this.#resolveOptions = resolveOptions
		this.#items = options.items().map(({ id, col, row, w, h }) => ({ id, col, row, w, h }))
		const own = this.#items.find((i) => i.id === context.item.id)
		this.#size = own
			? { w: own.w, h: own.h }
			: (options.sizeOf?.(context.item.id, context.item.data) ?? { w: 1, h: 1 })
		this.#metrics = signal(this.#measure())
		this.#observer =
			typeof ResizeObserver === 'undefined'
				? null
				: new ResizeObserver(() => {
						this.#metrics.value = this.#measure()
					})
		this.#observer?.observe(this.#container.element)
	}

	origin(): Cell | null {
		const own = this.#items.find((i) => i.id === this.#context.item.id)
		return own ? { col: own.col, row: own.row } : null
	}

	zones(): readonly Zone<Cell>[] {
		const { w, h } = this.#dragSize()
		const m = this.#metrics.peek()
		const others = this.#others()
		const el = this.#container.element
		const visibleRows = Math.ceil((el.scrollHeight - m.originY) / m.pitchY)
		const lastRow = Math.max(bottomRow(others), visibleRows - h, 0)
		const lastCol = this.#columns() - w
		const reach = 10_000
		const box = viewportRect(el)
		const zones: Zone<Cell>[] = []
		for (let row = 0; row <= lastRow; row++) {
			for (let col = 0; col <= lastCol; col++) {
				if (
					this.#options.collision === 'none' &&
					!isFree({ id: this.#context.item.id, col, row, w, h }, others, this.#columns())
				) {
					continue
				}
				const cell = this.#cellRect({ col, row }, w, h)
				const cx = cell.x + cell.width / 2
				const cy = cell.y + cell.height / 2
				let x0 = cx - m.pitchX / 2
				let x1 = cx + m.pitchX / 2
				let y0 = cy - m.pitchY / 2
				let y1 = cy + m.pitchY / 2
				if (col === 0) x0 -= reach
				if (col === lastCol) x1 += reach
				if (row === 0) y0 -= reach
				if (row === lastRow) y1 += reach
				x0 = Math.max(x0, box.x)
				y0 = Math.max(y0, box.y)
				x1 = Math.min(x1, box.x + box.width)
				y1 = Math.min(y1, box.y + box.height)
				if (x1 <= x0 || y1 <= y0) continue
				zones.push({
					containerId: this.#container.id,
					target: { col, row },
					rect: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
				})
			}
		}
		return zones
	}

	equals(a: Cell, b: Cell): boolean {
		return a.col === b.col && a.row === b.row
	}

	placement(target: Cell | null): Placement | null {
		const cell = this.#reflowTarget(target)
		if (!cell) return null
		const { w, h } = this.#dragSize()
		let { col, row } = clampCell(cell, w, this.#columns())
		if (this.#resolveOptions().compact) {
			const placed = this.#layout(cell).find((i) => i.id === this.#context.item.id)
			if (placed) ({ col, row } = placed)
		}
		return { rect: this.#cellRect({ col, row }, w, h) }
	}

	displacement(target: Cell | null): ReadonlyMap<ItemId, Vector> {
		const out = new Map<ItemId, Vector>()
		if (this.#options.reflow === 'drop' || this.#options.collision === 'none') return out
		const cell = this.#reflowTarget(target)
		if (!cell) return out
		const m = this.#metrics.value
		const next = new Map(this.#layout(cell).map((i) => [i.id, i]))
		for (const item of this.#items) {
			if (item.id === this.#context.item.id) continue
			const n = next.get(item.id)
			if (!n) continue
			const dx = (n.col - item.col) * m.pitchX
			const dy = (n.row - item.row) * m.pitchY
			if (dx !== 0 || dy !== 0) out.set(item.id, { x: dx, y: dy })
		}
		return out
	}

	growth(target: Cell | null): Size | null {
		const cell = this.#reflowTarget(target)
		if (!cell) return null
		const m = this.#metrics.value
		const rows = bottomRow(this.#layout(cell))
		const needed = m.originY + rows * m.pitchY - m.rowGap
		const style = getComputedStyle(this.#container.element)
		const current =
			this.#container.element.clientHeight -
			px(style.paddingBottom) +
			px(style.borderTopWidth)
		return needed > current ? { width: 0, height: needed - current } : null
	}

	navigate(current: Cell | null, direction: Direction): Cell | null {
		const start = current ?? this.origin()
		if (!start) return null
		const next = gridNavigate(
			start,
			direction,
			this.#dragSize().w,
			this.#columns(),
			bottomRow(this.#others())
		)
		if (current && this.equals(current, next)) return null
		this.#settle(next)
		return next
	}

	result(target: Cell): Cell {
		return clampCell(target, this.#dragSize().w, this.#columns())
	}

	dispose(): void {
		this.#observer?.disconnect()
		if (this.#timer) clearTimeout(this.#timer)
	}

	#others(): GridItem[] {
		return this.#items.filter((i) => i.id !== this.#context.item.id)
	}

	#dragSize(): { w: number; h: number } {
		return { w: Math.min(this.#size.w, this.#columns()), h: this.#size.h }
	}

	#layout(cell: Cell): GridItem[] {
		const key = `${this.#columns()}:${cell.col}:${cell.row}`
		let hit = this.#cache.get(key)
		if (!hit) {
			const moving = { id: this.#context.item.id, ...cell, ...this.#dragSize() }
			hit = resolveGrid(this.#items, moving, this.#resolveOptions())
			this.#cache.set(key, hit)
		}
		return hit
	}

	/** For `reflow: 'settle'`, the target after the delay. For other modes, `target`. */
	#reflowTarget(target: Cell | null): Cell | null {
		if (this.#options.reflow !== 'settle' || !target) return target
		const origin = this.origin()
		if (origin && this.equals(origin, target)) return target
		const settled = this.#settled.value
		if (settled && this.equals(settled, target)) return settled
		const key = `${target.col}:${target.row}`
		if (this.#pending !== key) {
			this.#pending = key
			if (this.#timer) clearTimeout(this.#timer)
			this.#timer = setTimeout(() => {
				this.#pending = null
				this.#settled.value = target
			}, this.#options.hoverDelay ?? 250)
		}
		return settled
	}

	#settle(cell: Cell): void {
		if (this.#timer) clearTimeout(this.#timer)
		this.#pending = null
		this.#settled.value = cell
	}

	#cellRect(cell: Cell, w: number, h: number): Rect {
		const m = this.#metrics.peek()
		return toViewportRect(this.#container.element, {
			x: m.originX + cell.col * m.pitchX,
			y: m.originY + cell.row * m.pitchY,
			width: w * m.pitchX - m.colGap,
			height: h * m.pitchY - m.rowGap
		})
	}

	#measure(): Metrics {
		const el = this.#container.element
		const style = getComputedStyle(el)
		const columns = this.#columns()
		const colGap = px(style.columnGap)
		const rowGap = px(style.rowGap)
		const contentW = el.clientWidth - px(style.paddingLeft) - px(style.paddingRight)
		const cellW = (contentW - colGap * (columns - 1)) / columns
		const rowH = px(style.gridAutoRows) || cellW
		return {
			originX: px(style.borderLeftWidth) + px(style.paddingLeft),
			originY: px(style.borderTopWidth) + px(style.paddingTop),
			pitchX: cellW + colGap,
			pitchY: rowH + rowGap,
			colGap,
			rowGap
		}
	}
}
