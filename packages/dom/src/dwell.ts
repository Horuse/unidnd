import type { ItemInfo, Point } from '@unidnd/core'

import type { DomDnd } from './dnd'

export interface DwellOptions {
	/** Time in ms that the pointer must stay over the element. The default is 600. */
	delay?: number
	/** Tells if the dragged item can start the dwell. Every item can by default. */
	accepts?: (item: ItemInfo) => boolean
	/** Runs when the pointer enters the element. */
	onEnter?: (item: ItemInfo) => void
	/** Runs when the pointer leaves the element, or the drag ends over it. */
	onLeave?: (item: ItemInfo) => void
	/** Runs once when the pointer stays over the element. The pointer must leave to run it again. */
	onDwell?: (item: ItemInfo) => void
}

/**
 * Tracks the element under a drag pointer. Use it to open something that the drag needs, for
 * example a collapsed group. A scroll under a pointer that does not move counts as a move. Returns
 * a function that stops it.
 */
export function dwell(dnd: DomDnd, element: HTMLElement, options: DwellOptions): () => void {
	const delay = options.delay ?? 600
	let timer: ReturnType<typeof setTimeout> | null = null
	let fired = false
	let over: ItemInfo | null = null
	let pointer: Point | null = null

	const clear = () => {
		if (timer) clearTimeout(timer)
		timer = null
	}

	const leave = () => {
		clear()
		fired = false
		const item = over
		over = null
		if (item) options.onLeave?.(item)
	}

	const check = () => {
		const item = dnd.manager.operation.peek()?.item
		const inside =
			pointer !== null &&
			document
				.elementsFromPoint(pointer.x, pointer.y)
				.some((hit) => hit === element || element.contains(hit))
		if (!item || !inside || options.accepts?.(item) === false) {
			leave()
			return
		}
		if (!over) {
			over = item
			options.onEnter?.(item)
		}
		if (timer || fired || !options.onDwell) return
		timer = setTimeout(() => {
			timer = null
			fired = true
			options.onDwell?.(item)
		}, delay)
	}

	const offMove = dnd.onMove((next) => {
		pointer = next
		check()
	})
	const onScroll = () => {
		if (over || pointer) check()
	}
	window.addEventListener('scroll', onScroll, { capture: true, passive: true })
	const offEnd = dnd.manager.events.on('dragend', () => {
		leave()
		pointer = null
	})

	return () => {
		leave()
		offMove()
		offEnd()
		window.removeEventListener('scroll', onScroll, { capture: true })
	}
}
