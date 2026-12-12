import type { CollisionAlgorithm } from './collision'
import type { Rect } from './geometry'
import type { AcceptCheck, DragCheck, DropCheck, PlaceCheck, Strategy } from './strategy'

export type ItemId = string
export type ContainerId = string

export type Direction = 'up' | 'down' | 'left' | 'right' | 'home' | 'end'

/**
 * Add `item` and `container` to this interface to type the `data` of items and containers: `declare
 * module '@unidnd/core' { interface DataTypes { item: { userId: string } } }`.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface DataTypes {}

/** The `data` of an item. It is `DataTypes['item']`, or a record when you did not set it. */
export type ItemData = DataTypes extends { item: infer T }
	? Readonly<T>
	: Readonly<Record<string, unknown>>

/** The `data` of a container. It is `DataTypes['container']`, or a record when you did not set it. */
export type ContainerData = DataTypes extends { container: infer T }
	? Readonly<T>
	: Readonly<Record<string, unknown>>

/** The public description of a draggable item. */
export interface ItemInfo {
	/** The unique id of the item. */
	readonly id: ItemId
	/** The type of the item. Containers use it to accept or reject the item. */
	readonly type: string | undefined
	/** The data that the item carries. */
	readonly data: ItemData | undefined
}

/** A draggable item that an adapter registers with the manager. */
export interface Item extends ItemInfo {
	containerId(): ContainerId
	disabled(): boolean
}

/** `true`: drag anywhere. `false`: do not drag. `'inside'`: drag only in the origin container. */
export type DragPermission = boolean | 'inside'

/** A drop container that an adapter registers with the manager. */
export interface Container {
	readonly id: ContainerId
	readonly data: ContainerData | undefined
	strategy(): Strategy
	/** `true` turns the container off. Nothing drops into it, and its items do not drag. */
	disabled(): boolean
	/** Tells if a user can drag an item of this container. Without it, the answer is `true`. */
	canDrag?(check: DragCheck): DragPermission
	accepts(check: AcceptCheck): boolean
	/**
	 * Tells if the item can drop at a place of this container. The start place of the item always
	 * passes. Without it, every place passes.
	 */
	canDrop?(check: DropCheck): boolean
	/**
	 * Gives the strategy target where the item goes, wherever the drag is in this container. `null`
	 * lets the pointer and the keyboard decide.
	 */
	placeAt?(check: PlaceCheck): unknown
	/** Collision algorithm for this container. `undefined` uses the manager default. */
	collision(): CollisionAlgorithm | undefined
	/** Viewport rect of the container, or `null` when it is not known. */
	bounds(): Rect | null
	/** Tells if the container can make a session. Without it, the container is always ready. */
	ready?(): boolean
}

/** Where the dragged item will be when the drop completes. */
export interface Placement {
	/** Viewport rect of the item at its new place. */
	rect: Rect
}

/**
 * The gap that the dragged item leaves in its origin container when it drops into another
 * container. A visual slot closes the gap. The strategy only describes it.
 */
export interface Leave {
	/** The item that leaves. */
	readonly item: ItemId
	readonly axis: 'x' | 'y'
	/** Size of the leaving item on `axis`. */
	readonly size: number
	/** Space between two items on `axis`. */
	readonly gap: number
	/** Size of the gap that the item leaves: `size` plus `gap`. */
	readonly step: number
	/** The items after the gap. They keep the offset of the drag until the gap closes. */
	readonly follow: readonly ItemId[]
}
