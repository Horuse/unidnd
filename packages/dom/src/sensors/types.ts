import type { Direction, Point, Rect } from '@unidnd/core'

import type { DomItem } from '../entities'

export type InputMode = 'pointer' | 'keyboard'

/** What a sensor can do with a drag. `DomDnd` gives the implementation. */
export interface SensorControls {
	start(item: DomItem, pointer: Point, rect: Rect, mode: InputMode): boolean
	move(pointer: Point, position: Point): void
	navigate(direction: Direction): void
	drop(): void
	cancel(): void
	isDragging(): boolean
}

/** Listens to input on one item. Returns a function that removes the listeners. */
export interface Sensor {
	attach(item: DomItem, controls: SensorControls): () => void
}
