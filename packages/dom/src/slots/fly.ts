import type { Rect } from '@unidnd/core'

import { animateFrames } from '../animate'
import {
	findScrollTarget,
	planKeyboardFlight,
	planScrollFlight,
	runPlan,
	scrollDistance
} from '../animation/scroll-sync'
import { parseEasing } from '../easing'
import { px } from '../measure'
import { clipsScroll } from '../offscreen'
import type { Fly } from '../visuals'

/** A distance that no screen reaches. The clip does not cut the ghost on the other axis. */
const FAR = 100_000

/** Moves `rect` along the axis to the nearest edge of `box`, where a ghost is fully cut. */
function pastEdge(rect: Rect, box: DOMRect, vertical: boolean): Rect {
	if (vertical) {
		if (rect.y >= box.bottom) return { ...rect, y: box.bottom }
		if (rect.y + rect.height <= box.top) return { ...rect, y: box.top - rect.height }
		return rect
	}
	if (rect.x >= box.right) return { ...rect, x: box.right }
	if (rect.x + rect.width <= box.left) return { ...rect, x: box.left - rect.width }
	return rect
}

/**
 * Flies the ghost in a straight line. When the place is outside the visible area of its scroll
 * container, the container scrolls during the flight, so the ghost stays on screen. When
 * `flight.offscreen` forbids the scroll, the container cuts the ghost instead.
 */
export const flyGhost: Fly = ({ operation, containers }, flight) => {
	const setGhost = (p: { x: number; y: number }) => {
		operation.position.value = p
	}
	const ease = parseEasing(flight.timing.easing)
	const holder = flight.containerId === undefined ? undefined : containers.get(flight.containerId)
	const element = holder?.ready() ? holder.element : undefined
	const live = () => {
		operation.layout.value++
		return flight.to()
	}
	const rect = live()
	const target = element ? findScrollTarget(element, rect) : null

	const straight = (aim: () => Rect = live) => {
		const first = aim()
		const start = operation.position.peek()
		const offset = { x: start.x - first.x, y: start.y - first.y }
		return animateFrames(flight.timing.duration, ease, (eased) => {
			const now = aim()
			setGhost({ x: now.x + offset.x * (1 - eased), y: now.y + offset.y * (1 - eased) })
		})
	}

	if (!target) {
		const box = element?.getBoundingClientRect()
		if (box && flight.kind !== 'keyboard') {
			const vertical = rect.y >= box.bottom || rect.y + rect.height <= box.top
			const horizontal = rect.x >= box.right || rect.x + rect.width <= box.left
			if (vertical || horizontal) {
				operation.clip.value = vertical
					? { x: -FAR, y: box.y, width: 2 * FAR, height: box.height }
					: { x: box.x, y: -FAR, width: box.width, height: 2 * FAR }
				return straight(() => pastEdge(live(), box, vertical))
			}
		}
		return straight()
	}
	const style = getComputedStyle(target.container)
	const vertical = target.direction === 'vertical'
	const padding = px(vertical ? style.rowGap : style.columnGap)
	if (flight.kind === 'keyboard') {
		const plan = planKeyboardFlight({
			target,
			rect,
			ghost: { ...operation.position.peek(), ...operation.size.peek() },
			padding,
			setGhost,
			live
		})
		return plan.moves ? runPlan(plan, flight.timing.duration, ease) : straight()
	}
	const size = vertical ? target.container.clientHeight : target.container.clientWidth
	if (!clipsScroll(flight.offscreen, scrollDistance(target, rect, padding), size)) {
		const plan = planScrollFlight({
			target,
			rect,
			from: operation.position.peek(),
			padding,
			setGhost,
			live
		})
		return runPlan(plan, plan.duration, ease)
	}
	const box = target.container.getBoundingClientRect()
	operation.clip.value = vertical
		? { x: -FAR, y: box.y, width: 2 * FAR, height: box.height }
		: { x: box.x, y: -FAR, width: box.width, height: 2 * FAR }
	return straight(() => pastEdge(live(), box, vertical))
}
