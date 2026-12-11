import { findScrollTarget } from '../animation/scroll-sync'
import { AutoScroller, type AutoScrollOptions } from '../auto-scroll'
import type { DomDnd } from '../dnd'
import { asDomContainer } from '../entities'
import type { Plugin } from './types'

/** `true` when the ghost flight scrolls the container itself, so the auto scroll must not. */
function flightScrolls(dnd: DomDnd): boolean {
	const operation = dnd.manager.operation.peek()
	const rect = operation?.placement.peek()?.rect
	const containerId = operation?.over.peek()?.containerId
	const container = containerId === undefined ? undefined : dnd.manager.getContainer(containerId)
	if (!rect || !container) return false
	const dom = asDomContainer(container)
	return dom.ready() && findScrollTarget(dom.element, rect) !== null
}

/** Scrolls the containers when the pointer is near their edge during a drag. */
export function autoScroll(options: AutoScrollOptions = {}): Plugin {
	return (dnd) => {
		let scroller: AutoScroller | null = null
		const stop = () => {
			scroller?.stop()
			scroller = null
		}
		const offs = [
			dnd.manager.events.on('dragstart', () => {
				if (dnd.mode === 'pointer')
					scroller = new AutoScroller(options, () => {
						dnd.manager.refresh()
					})
			}),
			dnd.manager.events.on('beforedrop', () => {
				if (options.stopOnDrop === true || flightScrolls(dnd)) stop()
			}),
			dnd.manager.events.on('beforecancel', stop),
			dnd.manager.events.on('dragend', stop),
			dnd.onMove((pointer) => scroller?.update(pointer))
		]
		return () => {
			stop()
			for (const off of offs) off()
		}
	}
}
