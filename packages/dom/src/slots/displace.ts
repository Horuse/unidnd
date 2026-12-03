import { effect } from '@unidnd/core'

import { StyleGuard } from '../style-guard'
import type { Mount } from '../visuals'

/**
 * Moves each element by the offset that the strategy gives. The move is a CSS transition. The
 * elements stay above the placeholder, so an item under the drop target stays visible.
 */
export const moveSiblings: Mount = ({ operation, containers, config }) => {
	const guard = new StyleGuard()
	const stop = effect(() => {
		const offsets = operation.displacement.value
		const { duration, easing } = config().siblingShift
		for (const container of containers.values()) {
			for (const item of container.items.values()) {
				if (item.id === operation.item.id) continue
				if (getComputedStyle(item.content).position === 'static') {
					guard.set(item.content, 'position', 'relative')
				}
				guard.set(item.content, 'zIndex', '9998')
				const offset = offsets.get(item.id)
				guard.set(item.content, 'transition', `transform ${duration}ms ${easing}`)
				guard.set(
					item.content,
					'transform',
					offset ? `translate3d(${offset.x}px, ${offset.y}px, 0)` : ''
				)
			}
		}
		return undefined
	})
	return () => {
		stop()
		guard.restore()
	}
}
