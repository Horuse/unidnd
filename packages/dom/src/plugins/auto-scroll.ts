import { AutoScroller, type AutoScrollOptions } from '../auto-scroll'
import type { Plugin } from './types'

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
				if (options.stopOnDrop === true) stop()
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
