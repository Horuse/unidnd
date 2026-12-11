import type { DragOperation, Leave, Rect } from '@unidnd/core'

import type { ResolvedAnimationConfig } from './animation/config'
import type { DomContainer, DomItem } from './entities'
import type { Motion, Timing } from './motion'
import type { ResolvedOffscreen } from './offscreen'

/** What a slot of the visuals can read. */
export interface SlotContext {
	readonly operation: DragOperation
	/** The element that the user drags. `undefined` when it is not in a container. */
	readonly dragged: DomItem | undefined
	readonly containers: ReadonlyMap<string, DomContainer>
	/** The timing of the animations. Read it when you need it, the user can change it. */
	readonly config: () => ResolvedAnimationConfig
}

/**
 * Starts one visual part of a drag. Run `effect` from `@unidnd/core` to follow the operation.
 * Return a function that removes what the slot made.
 */
export type Mount = (context: SlotContext) => () => void

/** A flight of the ghost. */
export interface Flight {
	/** `drop` and `cancel` end a drag. `keyboard` follows a key press. */
	kind: 'drop' | 'cancel' | 'keyboard'
	/** The place that the ghost flies to. It is read often, because the place can move. */
	to: () => Rect
	timing: Timing
	/** The container that holds the place. */
	containerId: string | undefined
	/** What to do when the place is outside the visible part of a scroll container. */
	offscreen: ResolvedOffscreen
}

/** Moves the ghost. Write the new position to `operation.position`. */
export type Fly = (context: SlotContext, flight: Flight) => Motion

/** Closes the gap of an item that leaves its container. */
export type Collapse = (context: SlotContext, leave: Leave, timing: Timing) => Motion

/** A change of the layout that `animateLayout` starts. */
export interface LayoutRequest {
	/** The items to move from their old place to the new one. */
	items: readonly DomItem[]
	/** The same items after `apply`. The adapter can make new elements, so ask again. */
	current: () => readonly DomItem[]
	/** Changes the layout and waits until the DOM is current. Run it once. */
	apply: () => Promise<void>
	/** Copies the classes that an item lost, so class-driven styles change with the move. */
	morph: boolean
	timing: Timing
}

/** Moves items from their place before `apply` to their place after it. */
export type Layout = (request: LayoutRequest) => Promise<void>

/** The visual parts of a drag. A slot set to `false` is off, and the adapter draws it. */
export interface Visuals {
	/** Hides the element that the user drags. */
	source: Mount | false
	/** Shows a copy of the dragged element that follows the pointer. */
	ghost: Mount | false
	/** Shows the box at the place where the element will go. */
	placeholder: Mount | false
	/** Moves the other elements out of the way. */
	displace: Mount | false
	/** Makes the container larger when the element needs more space. */
	grow: Mount | false
	/** Shows the grab cursor and blocks text selection. */
	page: Mount | false
	/** Moves the ghost to its place when the drag ends or a key moves it. */
	fly: Fly | false
	/** Closes the gap of an item that leaves its container. */
	collapse: Collapse | false
	/** Moves items after a change of the layout. */
	layout: Layout | false
}
