import {
	asDomContainer,
	type Direction,
	type DomContainer,
	layoutRect,
	type ListTarget,
	type Placement,
	type Point,
	type Rect,
	type Strategy,
	type StrategyContext,
	type StrategySession,
	type Vector,
	viewportRect,
	type Zone
} from '@unidnd/svelte'

export interface RadialOptions {
	/** Angle of the first slot in radians. Default: the top of the ring. */
	start?: number
}

/**
 * A sortable ring. Item `k` of `n` sits at the angle `start + 2 * PI * k / n` on the circle around
 * the center of the container. The drop result is the insert index in the ring without the dragged
 * item.
 */
export function radial(options: RadialOptions = {}): Strategy<ListTarget, ListTarget> {
	return {
		kind: 'radial',
		createSession: (context) => new RadialSession(context, options.start ?? -Math.PI / 2)
	}
}

class RadialSession implements StrategySession<ListTarget, ListTarget> {
	readonly #container: DomContainer
	readonly #context: StrategyContext
	readonly #start: number
	readonly #box: Rect
	readonly #center: Point
	readonly #radius: number
	readonly #outer: number
	readonly #draggedIndex: number
	readonly #others: { id: string; center: Point }[]

	constructor(context: StrategyContext, start: number) {
		this.#context = context
		this.#start = start
		this.#container = asDomContainer(context.container)
		const element = this.#container.element
		const box = viewportRect(element)
		this.#box = box
		this.#center = {
			x: box.x + element.clientLeft + element.clientWidth / 2,
			y: box.y + element.clientTop + element.clientHeight / 2
		}
		this.#outer = Math.min(element.clientWidth, element.clientHeight) / 2
		const items = this.#container.sortedItems().map((item) => {
			const r = layoutRect(item.content)
			return {
				id: item.id,
				index: item.index,
				center: { x: r.x + r.width / 2, y: r.y + r.height / 2 }
			}
		})
		const distances = items.map((i) =>
			Math.hypot(i.center.x - this.#center.x, i.center.y - this.#center.y)
		)
		this.#radius = distances.length
			? distances.reduce((a, b) => a + b, 0) / distances.length
			: this.#outer / 2
		this.#draggedIndex = items.find((i) => i.id === context.item.id)?.index ?? -1
		this.#others = items.filter((i) => i.id !== context.item.id)
	}

	#slotCount(): number {
		return this.#others.length + 1
	}

	#slot(index: number, count: number): Point {
		const angle = this.#start + (index / count) * Math.PI * 2
		return {
			x: this.#center.x + Math.cos(angle) * this.#radius,
			y: this.#center.y + Math.sin(angle) * this.#radius
		}
	}

	origin(): ListTarget | null {
		return this.#draggedIndex === -1 ? null : { index: this.#draggedIndex }
	}

	zones(): readonly Zone<ListTarget>[] {
		const count = this.#slotCount()
		const box = this.#box
		const step = (Math.PI * 2) / count
		const local = (p: Point) => `${p.x - box.x} ${p.y - box.y}`
		const onCircle = (angle: number): Point => ({
			x: this.#center.x + Math.cos(angle) * this.#outer,
			y: this.#center.y + Math.sin(angle) * this.#outer
		})

		return Array.from({ length: count }, (_, index) => {
			const from = this.#start + index * step - step / 2
			const to = from + step
			const path =
				count === 1
					? `M${local(onCircle(Math.PI))}A${this.#outer} ${this.#outer} 0 1 0 ${local(onCircle(0))}A${this.#outer} ${this.#outer} 0 1 0 ${local(onCircle(Math.PI))}z`
					: `M${local(this.#center)}L${local(onCircle(from))}A${this.#outer} ${this.#outer} 0 ${step > Math.PI ? 1 : 0} 1 ${local(onCircle(to))}z`
			return {
				containerId: this.#container.id,
				target: { index },
				rect: box,
				path,
				contains: (p: Point) => {
					const dx = p.x - this.#center.x
					const dy = p.y - this.#center.y
					if (Math.hypot(dx, dy) > this.#outer) return false
					const turn = (Math.atan2(dy, dx) - from + Math.PI * 4) % (Math.PI * 2)
					return count === 1 || turn <= step
				}
			}
		})
	}

	equals(a: ListTarget, b: ListTarget): boolean {
		return a.index === b.index
	}

	placement(target: ListTarget | null): Placement | null {
		if (!target) return null
		const { width, height } = this.#context.rect
		const slot = this.#slot(target.index, this.#slotCount())
		return { rect: { x: slot.x - width / 2, y: slot.y - height / 2, width, height } }
	}

	displacement(target: ListTarget | null): ReadonlyMap<string, Vector> {
		const count = target || this.#draggedIndex === -1 ? this.#slotCount() : this.#others.length
		const out = new Map<string, Vector>()
		this.#others.forEach(({ id, center }, j) => {
			const slot = target && j >= target.index ? j + 1 : j
			const to = this.#slot(slot, count)
			out.set(id, { x: to.x - center.x, y: to.y - center.y })
		})
		return out
	}

	growth(): null {
		return null
	}

	navigate(current: ListTarget | null, direction: Direction): ListTarget | null {
		const count = this.#slotCount()
		const from = current?.index ?? this.#draggedIndex
		if (direction === 'home') return { index: 0 }
		if (direction === 'end') return { index: count - 1 }
		const forward = direction === 'right' || direction === 'down'
		const backward = direction === 'left' || direction === 'up'
		if (!forward && !backward) return null
		if (from === -1) return { index: forward ? 0 : count - 1 }
		return { index: (from + (forward ? 1 : -1) + count) % count }
	}

	leavesContainer(): boolean {
		return false
	}

	result(target: ListTarget): ListTarget {
		return target
	}

	leave(): null {
		return null
	}

	dispose(): void {
		/* Nothing to release. */
	}
}
