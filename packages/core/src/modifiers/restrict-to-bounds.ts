import type { Modifier } from './types'

/** Keeps the ghost inside the source container. */
export const restrictToBounds: Modifier = ({ position, ghost, bounds }) => {
	if (!bounds) return position
	return {
		x: Math.max(bounds.x, Math.min(position.x, bounds.x + bounds.width - ghost.width)),
		y: Math.max(bounds.y, Math.min(position.y, bounds.y + bounds.height - ghost.height))
	}
}
