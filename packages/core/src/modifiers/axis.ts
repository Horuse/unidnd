import type { Modifier } from './types'

/** Keeps the ghost on its start row. */
export const restrictToHorizontalAxis: Modifier = ({ position, initial }) => ({
	x: position.x,
	y: initial.y
})

/** Keeps the ghost on its start column. */
export const restrictToVerticalAxis: Modifier = ({ position, initial }) => ({
	x: initial.x,
	y: position.y
})
