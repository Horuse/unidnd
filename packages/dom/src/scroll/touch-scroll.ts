const DECELERATION = 0.92
const VELOCITY_STOP = 0.05
const VELOCITY_ALPHA = 0.7

/**
 * Scrolls a container with a finger after the press did not become a drag. Items use `touch-action:
 * none`, so the browser does not scroll. The scroll continues with momentum when the finger lifts.
 */
export class TouchScroll {
	#target: Element | null = null
	#last = { x: 0, y: 0 }
	#lastTime = 0
	#velocity = { x: 0, y: 0 }
	#frame: number | null = null

	get isScrolling(): boolean {
		return this.#target !== null
	}

	/**
	 * Starts the scroll. `origin` is the place of the press. The longer move from `origin` to `x,
	 * y` chooses the axis, and the container must scroll on that axis.
	 */
	start(
		from: HTMLElement,
		x: number,
		y: number,
		origin: { x: number; y: number } = { x, y }
	): void {
		this.stopMomentum()
		const axis = Math.abs(x - origin.x) > Math.abs(y - origin.y) ? 'x' : 'y'
		this.#target = scrollableParent(from, axis)
		this.#last = { x, y }
		this.#lastTime = Date.now()
		this.#velocity = { x: 0, y: 0 }
	}

	update(x: number, y: number): void {
		if (!this.#target) return
		const dx = this.#last.x - x
		const dy = this.#last.y - y
		const now = Date.now()
		const dt = now - this.#lastTime
		this.#target.scrollBy(dx, dy)
		if (dt > 0) {
			this.#velocity.x = VELOCITY_ALPHA * (dx / dt) + (1 - VELOCITY_ALPHA) * this.#velocity.x
			this.#velocity.y = VELOCITY_ALPHA * (dy / dt) + (1 - VELOCITY_ALPHA) * this.#velocity.y
		}
		this.#last = { x, y }
		this.#lastTime = now
	}

	end(): void {
		const target = this.#target
		this.#target = null
		if (target) this.#momentum(target)
	}

	stopMomentum(): void {
		if (this.#frame !== null) {
			cancelAnimationFrame(this.#frame)
			this.#frame = null
		}
	}

	#momentum(target: Element): void {
		const tick = () => {
			this.#velocity.x *= DECELERATION
			this.#velocity.y *= DECELERATION
			if (
				Math.abs(this.#velocity.x) < VELOCITY_STOP &&
				Math.abs(this.#velocity.y) < VELOCITY_STOP
			) {
				this.#frame = null
				return
			}
			target.scrollBy(this.#velocity.x * 16, this.#velocity.y * 16)
			this.#frame = requestAnimationFrame(tick)
		}
		this.#frame = requestAnimationFrame(tick)
	}
}

/** Finds the nearest parent that can scroll on `axis`, or the other axis, or the page. */
export function scrollableParent(element: HTMLElement, axis: 'x' | 'y' = 'y'): Element | null {
	const other = axis === 'x' ? 'y' : 'x'
	return nearest(element, axis) ?? nearest(element, other) ?? document.scrollingElement
}

function nearest(element: HTMLElement, axis: 'x' | 'y'): Element | null {
	let parent = element.parentElement
	while (parent && parent !== document.body) {
		const style = getComputedStyle(parent)
		const horizontal = axis === 'x'
		const overflow = horizontal ? style.overflowX : style.overflowY
		const room = horizontal
			? parent.scrollWidth > parent.clientWidth
			: parent.scrollHeight > parent.clientHeight
		if (isScrollable(overflow) && room) return parent
		parent = parent.parentElement
	}
	return null
}

function isScrollable(overflow: string): boolean {
	return overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay'
}
