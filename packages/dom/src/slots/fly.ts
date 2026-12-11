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

	const straight = () => {
		const start = operation.position.peek()
		const offset = { x: start.x - rect.x, y: start.y - rect.y }
		return animateFrames(flight.timing.duration, ease, (eased) => {
			const now = live()
			setGhost({ x: now.x + offset.x * (1 - eased), y: now.y + offset.y * (1 - eased) })
		})
	}

	if (!target) return straight()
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
	operation.clip.value = { x: box.x, y: box.y, width: box.width, height: box.height }
	const motion = straight()
	void motion.finished.finally(() => {
		operation.clip.value = null
	})
	return motion
}
