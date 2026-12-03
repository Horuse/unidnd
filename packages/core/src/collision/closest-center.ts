import { center, distanceBetween } from '../geometry'
import type { CollisionAlgorithm } from './types'

/** Selects the zone whose center is nearest to the center of the ghost. */
export const closestCenter: CollisionAlgorithm = ({ zones, ghost }) => {
	const point = center(ghost)
	let best: (typeof zones)[number] | null = null
	let bestDistance = Infinity
	for (const zone of zones) {
		const d = distanceBetween(point, center(zone.rect))
		if (d < bestDistance) {
			bestDistance = d
			best = zone
		}
	}
	return best
}
