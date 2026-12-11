import type { Zone } from './collision'
import type { Rect, Size, Vector } from './geometry'
import type { Container, ContainerId, Direction, ItemId, ItemInfo, Leave, Placement } from './types'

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
 * Maps the `kind` of a strategy to its `target` and `result` types. A package that makes a strategy
 * adds its entry with `declare module '@unidnd/core'`. Drop events then narrow by `kind`.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface StrategyTypes {}

type Kinds = keyof StrategyTypes

/** The origin of a drop. `target` is `null` when the strategy has no origin target. */
export type DropSource = [Kinds] extends [never]
	? { readonly kind: string; readonly target: unknown }
	: {
			[K in Kinds]: { readonly kind: K; readonly target: StrategyTypes[K]['target'] | null }
		}[Kinds]

/** The destination of a drop. `result` is what the strategy gives to the user. */
export type DropDestination = [Kinds] extends [never]
	? { readonly kind: string; readonly result: unknown }
	: {
			[K in Kinds]: { readonly kind: K; readonly result: StrategyTypes[K]['result'] }
		}[Kinds]

/** A place in a container that the strategy of the container gives. */
export type DropPlace = [Kinds] extends [never]
	? { readonly kind: string; readonly target: unknown }
	: {
			[K in Kinds]: { readonly kind: K; readonly target: StrategyTypes[K]['target'] }
		}[Kinds]

/** The input of a `placeAt` rule. */
export interface PlaceCheck {
	readonly item: ItemInfo
	/** Where the item comes from. */
	readonly source: DropSource & { readonly containerId: ContainerId }
}

/** The input of a `canDrop` rule. */
export interface DropCheck extends PlaceCheck {
	/** The place in the container that has the rule. */
	readonly target: DropPlace & { readonly containerId: ContainerId }
}

/**
 * Defines how one container accepts a dragged item. The strategy owns the meaning of `TTarget` (for
 * example a list index or a grid cell). The manager does not read `TTarget`.
 */
export interface Strategy<TTarget = unknown, TResult = unknown> {
	readonly kind: string
	/**
	 * `true` when a virtualizer renders only some items. The scroll position of the container is
	 * then not saved on drop.
	 */
	readonly virtualized?: boolean
	/** `false` when the keyboard cannot move an item into this container. The default is `true`. */
	readonly keyboardAcross?: boolean
	createSession(context: StrategyContext): StrategySession<TTarget, TResult>
}

/**
 * State of one strategy for one drag. Each method that takes `target` gets the current target in
 * this container, or `null` when the drag is not over it.
 */
export interface StrategySession<TTarget = unknown, TResult = unknown> {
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
	/** Value that the drop event gives to the user. */
	result(target: TTarget): TResult
	/** The gap that the item leaves when it drops into another container. */
	leave?(): Leave | null
	dispose(): void
}
