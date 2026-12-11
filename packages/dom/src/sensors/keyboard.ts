import type { Direction } from '@unidnd/core'

import type { DomItem } from '../entities'
import type { Sensor, SensorControls } from './types'

const DIRECTIONS: Record<string, Direction> = {
	ArrowUp: 'up',
	ArrowDown: 'down',
	ArrowLeft: 'left',
	ArrowRight: 'right',
	Home: 'home',
	End: 'end'
}

/** Space or Enter starts and drops. Arrow keys, Home and End move. Escape cancels. */
export function keyboardSensor(): Sensor {
	return {
		attach(item: DomItem, controls: SensorControls) {
			let active = false
			const onKey = (e: KeyboardEvent) => {
				if (e.target !== item.handle) return
				if (!active) {
					if (e.key !== ' ' && e.key !== 'Enter') return
					if (item.disabled() || controls.isDragging()) return
					e.preventDefault()
					const r = item.content.getBoundingClientRect()
					const rect = { x: r.left, y: r.top, width: r.width, height: r.height }
					active = controls.start({
						item,
						pointer: { x: r.left + r.width / 2, y: r.top + r.height / 2 },
						rect,
						mode: 'keyboard'
					})
					return
				}
				const direction = DIRECTIONS[e.key]
				if (direction) {
					e.preventDefault()
					controls.navigate(direction)
				} else if (e.key === ' ' || e.key === 'Enter') {
					e.preventDefault()
					active = false
					controls.drop()
				} else if (e.key === 'Escape' || e.key === 'Tab') {
					e.preventDefault()
					active = false
					controls.cancel()
				}
			}
			const onBlur = () => {
				if (!active) return
				active = false
				controls.cancel()
			}
			item.handle.addEventListener('keydown', onKey)
			item.handle.addEventListener('blur', onBlur)
			return () => {
				item.handle.removeEventListener('keydown', onKey)
				item.handle.removeEventListener('blur', onBlur)
			}
		}
	}
}
