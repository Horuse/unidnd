import { effect } from '@unidnd/core'

import { px } from '../measure'
import { StyleGuard } from '../style-guard'
import type { Mount } from '../visuals'

/**
 * Adds bottom and right padding to a container when the strategy says it needs more space. The
 * padding changes with the slot collapse timing.
 */
export const growContainers: Mount = ({ operation, containers, config }) => {
	const guard = new StyleGuard()
	const base = new Map<HTMLElement, { bottom: number; right: number }>()
	const baseOf = (element: HTMLElement) => {
		let value = base.get(element)
		if (!value) {
			const style = getComputedStyle(element)
			value = { bottom: px(style.paddingBottom), right: px(style.paddingRight) }
			base.set(element, value)
			const { duration, easing } = config().slotCollapse
			const move = `${duration}ms ${easing}`
			const own = element.style.transition
			guard.set(
				element,
				'transition',
				`${own ? `${own}, ` : ''}padding-bottom ${move}, padding-right ${move}`
			)
			guard.set(element, 'paddingBottom', element.style.paddingBottom)
			guard.set(element, 'paddingRight', element.style.paddingRight)
		}
		return value
	}
	const stop = effect(() => {
		operation.trackLayout()
		for (const [id, session] of operation.sessions) {
			const container = containers.get(id)
			if (!container) continue
			const growth = session.growth(operation.targetIn(id))
			const el = container.element
			const start = baseOf(el)
			guard.set(
				el,
				'paddingBottom',
				growth?.height
					? `${start.bottom + growth.height}px`
					: guard.original(el, 'paddingBottom')
			)
			guard.set(
				el,
				'paddingRight',
				growth?.width
					? `${start.right + growth.width}px`
					: guard.original(el, 'paddingRight')
			)
		}
		return undefined
	})
	return () => {
		stop()
		guard.restore()
	}
}
