import type { Zone } from './collision'
import type { Rect, Size, Vector } from './geometry'
import type {
	Container,
	ContainerData,
	ContainerId,
	Direction,
	ItemId,
	ItemInfo,
	Leave,
	Placement
} from './types'

export interface StrategyContext {
	readonly container: Container
	readonly item: ItemInfo
	/** Viewport rect of the item when the drag started. */
	readonly rect: Rect
	readonly originContainerId: ContainerId
	/** `true` when the drag started in this container. */
	readonly isOrigin: boolean
}

/**
 * Maps the `kind` of a strategy to its place type. A package that makes a strategy adds its entry
 * with `declare module '@unidnd/core'`. Drop events then narrow by `kind`.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface StrategyTypes {}

type Kinds = keyof StrategyTypes

type Data = ContainerData | undefined

/** The `kind` of a strategy and a place that it gives. */
export type KindPlace = [Kinds] extends [never]
	? { readonly kind: string; readonly place: unknown }
	: { [K in Kinds]: { readonly kind: K; readonly place: StrategyTypes[K] } }[Kinds]

/** A container, and the `data` that it carries. */
export interface ContainerRef {
	readonly containerId: ContainerId
	readonly data: Data
}

/** Where an item comes from. `place` is `null` when the strategy has no start place. */
export type DropFrom = ContainerRef &
	([Kinds] extends [never]
		? { readonly kind: string; readonly place: unknown }
		: { [K in Kinds]: { readonly kind: K; readonly place: StrategyTypes[K] | null } }[Kinds])

/** Where an item goes. */
export type DropTo = ContainerRef & KindPlace

/** The input of a `canDrag` rule. */
export interface DragCheck {
	readonly item: ItemInfo
	readonly from: DropFrom
}

/** The input of an `accepts` rule. */
export interface AcceptCheck extends DragCheck {
	/** The container that has the rule. */
	readonly to: ContainerRef
}

/** The input of a `placeAt` rule. */
export interface PlaceCheck<TPlace = unknown> extends AcceptCheck {
	/** The start place of the item in this container, or `null` when it comes from another one. */
	readonly origin: TPlace | null
}

/** The input of a `canDrop` rule. */
export interface DropCheck<TPlace = unknown> extends AcceptCheck {
	/** The place in this container that the rule must allow. */
	readonly place: TPlace
}

/**
 * Defines how one container accepts a dragged item. The strategy owns the meaning of `TTarget` (for
 * example a list index or a grid cell). The manager does not read `TTarget`.
 */
export interface Strategy<TTarget = unknown> {
	readonly kind: string
	/**
	 * `true` when a virtualizer renders only some items. The scroll position of the container is
	 * then not saved on drop.
	 */
	readonly virtualized?: boolean
	/** `false` when the keyboard cannot move an item into this container. The default is `true`. */
	readonly keyboardAcross?: boolean
	createSession(context: StrategyContext): StrategySession<TTarget>
}

/**
 * State of one strategy for one drag. Each method that takes `target` gets the current target in
 * this container, or `null` when the drag is not over it.
 */
export interface StrategySession<TTarget = unknown> {
	/**
	 * Target that matches the start place of the item. `null` when the item comes from another
	 * container.
	 */
	origin(): TTarget | null
	/** Zones in viewport space. The collision algorithm selects one of them. */
	zones(): readonly Zone<TTarget>[]
	equals(a: TTarget, b: TTarget): boolean
	/** Where the item goes for `target`. */
	placement(target: TTarget | null): Placement | null
	/** Offset of each item that must move away for `target`. */
	displacement(target: TTarget | null): ReadonlyMap<ItemId, Vector>
	/** Extra size that the container needs for `target`. */
	growth(target: TTarget | null): Size | null
	/** Next target for a keyboard move, or `null` to stay. */
	navigate(current: TTarget | null, direction: Direction): TTarget | null
	/** `true` when a key moves the drag out of this container instead of inside it. */
	leavesContainer?(direction: Direction): boolean
	/** Moves a target that the application gives into the range of this container. */
	normalize?(target: TTarget): TTarget
	/** The gap that the item leaves when it drops into another container. */
	leave?(): Leave | null
	dispose(): void
}
