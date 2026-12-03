import type { Point, Rect } from '../geometry'

/** An area in viewport space. A drop over it selects `target`. */
export interface Zone<TTarget = unknown> {
	containerId: string
	target: TTarget
	/** Bounding box. Used when `contains` is missing, and for sorting. */
	rect: Rect
	/** Hit test for a shape that is not a rect. */
	contains?: (point: Point) => boolean
	/** SVG path data of the shape, relative to the top-left corner of `rect`. For overlays. */
	path?: string
}

export interface CollisionContext<TTarget = unknown> {
	zones: readonly Zone<TTarget>[]
	pointer: Point
	ghost: Rect
}

/** Selects the zone that the drag is over, or returns `null`. */
export type CollisionAlgorithm = <TTarget>(
	context: CollisionContext<TTarget>
) => Zone<TTarget> | null
