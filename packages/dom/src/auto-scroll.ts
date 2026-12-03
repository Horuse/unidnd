import type { Point } from '@unidnd/core'

export interface AutoScrollOptions {
	/** Size of the edge area as a part of the container size. The default is 0.3. */
	zoneRatio?: number
	/** Largest scroll speed in px per frame at 60 frames per second. The default is 30. */
	maxSpeed?: number
	/** Stops the scroll when the pointer lifts over a target. The default is false. */
	stopOnDrop?: boolean
}

interface Axis<T> {
	direction: T | null
	speed: number
}

/** Distance in px beyond the container edge in which a started scroll continues. */
const OVERSHOOT = 40

/** Elements that scroll while a drag is near their edge. */
const SCROLL_SELECTOR = '[data-unidnd-container], [data-unidnd-scroll]'

function overflows(value: string): boolean {
	return value === 'auto' || value === 'scroll' || value === 'overlay'
}

function scrollables(point: Point): HTMLElement[] {
	return document
		.elementsFromPoint(point.x, point.y)
		.filter((element): element is HTMLElement => {
			if (!(element instanceof HTMLElement) || !element.matches(SCROLL_SELECTOR)) return false
			const style = getComputedStyle(element)
			return (
				(overflows(style.overflowY) && element.scrollHeight > element.clientHeight) ||
				(overflows(style.overflowX) && element.scrollWidth > element.clientWidth)
			)
		})
}

/** Tells if another drag container, which is not nested with `container`, is under the pointer. */
function overOther(point: Point, container: HTMLElement): boolean {
	return document
		.elementsFromPoint(point.x, point.y)
		.some(
			(element) =>
				element instanceof HTMLElement &&
				element.matches(SCROLL_SELECTOR) &&
				!element.contains(container) &&
				!container.contains(element)
		)
}

/** Speed curve with three steps: slow near the zone start and fast near the edge. */
function curve(proximity: number, maxSpeed: number): number {
	let base: number
	if (proximity < 0.33) base = 2 + proximity * 3 * 6
	else if (proximity < 0.66) base = 8 + (proximity - 0.33) * 3 * 10
	else base = 18 + (proximity - 0.66) * 3 * 12
	return base * (maxSpeed / 30)
}

/**
 * Scrolls the containers under the pointer when the pointer is near their edge. Call `update` on
 * each pointer move and `stop` at the end of the drag. `onScroll` runs shortly after a frame that
 * scrolled, so the adapter can measure the zones again.
 */
export class AutoScroller {
	readonly #ratio: number
	readonly #max: number
	readonly #onScroll: () => void
	readonly #frames = new Map<HTMLElement, number>()
	#pointer: Point = { x: 0, y: 0 }
	#refresh: ReturnType<typeof setTimeout> | null = null
	readonly stopOnDrop: boolean

	constructor(options: AutoScrollOptions, onScroll: () => void) {
		this.#ratio = options.zoneRatio ?? 0.3
		this.#max = options.maxSpeed ?? 30
		this.stopOnDrop = options.stopOnDrop ?? false
		this.#onScroll = onScroll
	}

	update(pointer: Point): void {
		this.#pointer = pointer
		const sticky = [...this.#frames.keys()].filter(
			(container) => !overOther(pointer, container)
		)
		const containers = [...new Set([...scrollables(pointer), ...sticky])]
		for (const [container, frame] of this.#frames) {
			if (!containers.includes(container)) {
				cancelAnimationFrame(frame)
				this.#frames.delete(container)
			}
		}
		for (const container of containers) {
			const active = this.#zone(container).scroll
			if (active && !this.#frames.has(container)) this.#start(container)
			else if (!active && this.#frames.has(container)) this.#halt(container)
		}
	}

	stop(): void {
		for (const frame of this.#frames.values()) cancelAnimationFrame(frame)
		this.#frames.clear()
		if (this.#refresh) clearTimeout(this.#refresh)
		this.#refresh = null
	}

	#zone(container: HTMLElement): {
		scroll: boolean
		x: Axis<'left' | 'right'>
		y: Axis<'up' | 'down'>
	} {
		const rect = container.getBoundingClientRect()
		const { x, y } = this.#pointer
		const zoneY = rect.height * this.#ratio
		const zoneX = rect.width * this.#ratio
		const sticky = this.#frames.has(container)
		const overshootY = sticky ? Math.min(zoneY, OVERSHOOT) : 0
		const overshootX = sticky ? Math.min(zoneX, OVERSHOOT) : 0
		const top = y - rect.top
		const bottom = rect.bottom - y
		const left = x - rect.left
		const right = rect.right - x

		const insideX = left >= 0 && right >= 0
		const insideY = top >= 0 && bottom >= 0

		const vertical: Axis<'up' | 'down'> = { direction: null, speed: 0 }
		if (insideX && top < zoneY && top > -overshootY) {
			vertical.direction = 'up'
			vertical.speed = curve(Math.min(1, 1 - top / zoneY), this.#max)
		} else if (insideX && bottom < zoneY && bottom > -overshootY) {
			vertical.direction = 'down'
			vertical.speed = curve(Math.min(1, 1 - bottom / zoneY), this.#max)
		}

		const horizontal: Axis<'left' | 'right'> = { direction: null, speed: 0 }
		if (insideY && left < zoneX && left > -overshootX) {
			horizontal.direction = 'left'
			horizontal.speed = curve(Math.min(1, 1 - left / zoneX), this.#max)
		} else if (insideY && right < zoneX && right > -overshootX) {
			horizontal.direction = 'right'
			horizontal.speed = curve(Math.min(1, 1 - right / zoneX), this.#max)
		}

		return {
			scroll: vertical.direction !== null || horizontal.direction !== null,
			x: horizontal,
			y: vertical
		}
	}

	#start(container: HTMLElement): void {
		let last = 0
		const tick = (time: number) => {
			if (!this.#frames.has(container)) return
			const delta = last ? time - last : 16
			last = time
			const zone = this.#zone(container)
			if (!zone.scroll) {
				this.#halt(container)
				return
			}
			const canY =
				(zone.y.direction === 'up' && container.scrollTop > 0) ||
				(zone.y.direction === 'down' &&
					container.scrollTop < container.scrollHeight - container.clientHeight)
			const canX =
				(zone.x.direction === 'left' && container.scrollLeft > 0) ||
				(zone.x.direction === 'right' &&
					container.scrollLeft < container.scrollWidth - container.clientWidth)
			if (canX || canY) {
				const scale = delta / 16
				container.scrollBy({
					top: canY
						? (zone.y.direction === 'up' ? -zone.y.speed : zone.y.speed) * scale
						: 0,
					left: canX
						? (zone.x.direction === 'left' ? -zone.x.speed : zone.x.speed) * scale
						: 0,
					behavior: 'auto'
				})
				this.#scheduleRefresh()
			}
			this.#frames.set(container, requestAnimationFrame(tick))
		}
		this.#frames.set(container, requestAnimationFrame(tick))
	}

	#halt(container: HTMLElement): void {
		const frame = this.#frames.get(container)
		if (frame !== undefined) cancelAnimationFrame(frame)
		this.#frames.delete(container)
	}

	#scheduleRefresh(): void {
		if (this.#refresh) return
		this.#refresh = setTimeout(() => {
			this.#refresh = null
			this.#onScroll()
		}, 10)
	}
}
