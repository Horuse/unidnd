import type { Size } from '../geometry'
import { intersection } from '../geometry'
import type { CollisionAlgorithm } from './types'

/** Pixels, or a percent string such as `'25%'` of the smaller ghost side. */
export type OverlapThreshold = number | `${number}%`

function toPixels(threshold: OverlapThreshold, ghost: Size): number {
	if (typeof threshold === 'number') return threshold
	return (parseFloat(threshold) / 100) * Math.min(ghost.width, ghost.height)
}

/**
 * Selects the first zone that the ghost overlaps by more than `threshold` on both axes. The default
 * threshold is 0, so any overlap selects the zone.
 */
export function overlap(threshold: OverlapThreshold = 0): CollisionAlgorithm {
	return ({ zones, ghost }) => {
		const min = toPixels(threshold, ghost)
		for (const zone of zones) {
			const shared = intersection(ghost, zone.rect)
			if (shared.width > min && shared.height > min) return zone
		}
		return null
	}
}
