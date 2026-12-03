import { animateFrames } from '../animate'
import {
	findScrollTarget,
	planKeyboardFlight,
	planScrollFlight,
	runPlan
} from '../animation/scroll-sync'
import { parseEasing } from '../easing'
import { px } from '../measure'
import type { Fly } from '../visuals'

/**
 * Flies the ghost in a straight line. When the place is outside the visible area of its scroll
 * container, the container scrolls during the flight, so the ghost stays on screen.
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

	if (target) {
		const style = getComputedStyle(target.container)
		const padding = px(target.direction === 'vertical' ? style.rowGap : style.columnGap)
		if (flight.kind === 'keyboard') {
			const plan = planKeyboardFlight({
				target,
				rect,
				ghost: { ...operation.position.peek(), ...operation.size.peek() },
				padding,
				setGhost,
				live
			})
			if (plan.moves) return runPlan(plan, flight.timing.duration, ease)
		} else {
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
	}
	const start = operation.position.peek()
	const offset = { x: start.x - rect.x, y: start.y - rect.y }
	return animateFrames(flight.timing.duration, ease, (eased) => {
		const now = live()
		setGhost({ x: now.x + offset.x * (1 - eased), y: now.y + offset.y * (1 - eased) })
	})
}
