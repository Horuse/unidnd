import type { Point } from '../geometry'
import type { Modifier } from './types'

/** Moves the ghost to the nearest grid point. A number sets the same step on both axes. */
export function snapToGrid(step: number | Point): Modifier {
	const sx = typeof step === 'number' ? step : step.x
	const sy = typeof step === 'number' ? step : step.y
	return ({ position }) => ({
		x: Math.round(position.x / sx) * sx,
		y: Math.round(position.y / sy) * sy
	})
}
