import type {
	CollisionAlgorithm,
	DragPermission,
	DropCheck,
	ItemInfo,
	PlaceCheck,
	Strategy
} from '@unidnd/core'
import type { Snippet } from 'svelte'
import type { HTMLAttributes } from 'svelte/elements'

/** The event that a droppable receives when an item drops into it. */
export interface DropInfo<TResult> {
	/** The item that dropped. */
	item: ItemInfo
	/** Strategy result, for example `{ index }` for a list or `{ col, row }` for a free grid. */
	result: TResult
	/** The container that the item came from, and its position there. */
	source: { containerId: string; target: unknown }
}

export interface DroppableProps<TTarget, TResult> extends Omit<
	HTMLAttributes<HTMLDivElement>,
	'ondrop'
> {
	/** The unique id of the container. */
	id: string
	/** The strategy that decides what a drop target is, for example `list()` or `grid()`. */
	strategy: Strategy<TTarget, TResult>
	/** The item types, or a check, that this container accepts. It accepts every item by default. */
	accepts?: boolean | string | readonly string[] | ((item: ItemInfo) => boolean)
	/**
	 * Tells if a user can drag an item of this container. `'inside'` keeps the item in this
	 * container. The default is `true`.
	 */
	canDrag?: DragPermission | ((item: ItemInfo) => DragPermission)
	/**
	 * Tells if the item can drop at a place of this container. The start place of the item always
	 * passes.
	 */
	canDrop?: (check: DropCheck & { readonly target: { readonly target: TTarget } }) => boolean
	/**
	 * Gives the target where the item goes, wherever the drag is in this container. `null` lets the
	 * pointer and the keyboard decide.
	 */
	placeAt?: (check: PlaceCheck) => TTarget | null
	/** Turns the container off. Nothing drops into it, and its items do not drag. */
	disabled?: boolean
	/** The data that the container carries. */
	data?: Record<string, unknown>
	/** Replaces the collision algorithm that finds the container under the pointer. */
	collision?: CollisionAlgorithm
	/** Runs when an item drops into this container. */
	ondrop?: (event: DropInfo<TResult>) => void
	children?: Snippet
}
