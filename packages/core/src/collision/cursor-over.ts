import { contains } from '../geometry'
import type { CollisionAlgorithm } from './types'

/** Selects the first zone that contains the pointer. */
export const cursorOver: CollisionAlgorithm = ({ zones, pointer }) =>
	zones.find((zone) => (zone.contains ?? ((p) => contains(zone.rect, p)))(pointer)) ?? null
