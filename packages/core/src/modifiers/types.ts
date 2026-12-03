import type { Point, Rect, Size } from '../geometry'

export interface ModifierContext {
	/** Ghost position that the sensor reports, in viewport space. */
	position: Point
	/** Ghost position when the drag started. */
	initial: Point
	ghost: Size
	/** Viewport rect of the source container, or `null` when it is not known. */
	bounds: Rect | null
}

/** Changes the ghost position. Modifiers run in sequence. */
export type Modifier = (context: ModifierContext) => Point
