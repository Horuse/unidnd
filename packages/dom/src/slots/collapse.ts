import { px } from '../measure'
import type { Motion } from '../motion'
import { animateElement, NO_MOTION } from '../motion'
import { StyleGuard } from '../style-guard'
import type { Collapse } from '../visuals'

/**
 * The slot closes at once, and the items after it keep their place on the screen. Their offset does
 * not change in time, so it cannot move out of step with the layout. The container keeps the space
 * of the slot as padding. The padding shrinks, so the container size changes smoothly.
 */
export const collapseSlot: Collapse = ({ dragged, containers }, leave, timing) => {
	if (!dragged) return NO_MOTION
	const horizontal = leave.axis === 'x'
	const container = containers.get(dragged.containerId())
	const guard = new StyleGuard()
	const size = horizontal ? 'width' : 'height'
	const pull = horizontal ? 'marginRight' : 'marginBottom'
	const pad = horizontal ? 'paddingRight' : 'paddingBottom'
	const rest = leave.step - (leave.size + leave.gap)
	const move = (value: number) =>
		horizontal ? `translate3d(${value}px, 0px, 0)` : `translate3d(0px, ${value}px, 0)`

	const motions: Motion[] = []
	const holder = container?.ready() ? container.element : undefined
	const padding = holder ? px(getComputedStyle(holder)[pad]) : 0

	guard.set(dragged.element, 'flexShrink', '0')
	guard.set(dragged.element, 'overflow', 'hidden')
	guard.set(dragged.element, size, '0px')
	guard.set(dragged.element, pull, `${-leave.gap}px`)
	for (const id of leave.follow) {
		const element = container?.items.get(id)?.content
		if (!element) continue
		const place = rest === 0 ? 'none' : move(-rest)
		motions.push(animateElement(element, [{ transform: place }, { transform: place }], timing))
	}
	if (holder) {
		const room = leave.size + leave.gap
		motions.push(
			animateElement(
				holder,
				[{ [pad]: `${padding + room}px` }, { [pad]: `${padding}px` }],
				timing
			)
		)
	}
	return {
		finished: Promise.all(motions.map((m) => m.finished)).then(() => undefined),
		cancel() {
			for (const m of motions) m.cancel()
			guard.restore()
		}
	}
}
