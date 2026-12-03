import { center, contains } from '../geometry'
import type { CollisionAlgorithm } from './types'

/** Selects the first zone that contains the center of the ghost. */
export const centerPoint: CollisionAlgorithm = ({ zones, ghost }) => {
	const point = center(ghost)
	return zones.find((zone) => (zone.contains ?? ((p) => contains(zone.rect, p)))(point)) ?? null
}
