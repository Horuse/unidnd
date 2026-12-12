import type {
	AcceptCheck,
	CollisionAlgorithm,
	ContainerData,
	ContainerRef,
	DragCheck,
	DragPermission,
	DropCheck,
	DropFrom,
	ItemInfo,
	PlaceCheck,
	Strategy
} from '@unidnd/core'
import type { Offscreen } from '@unidnd/dom'
import type { Snippet } from 'svelte'
import type { HTMLAttributes } from 'svelte/elements'

export interface DroppableProps<TPlace> extends Omit<HTMLAttributes<HTMLDivElement>, 'ondrop'> {
	/** The unique id of the container. */
	id: string
	/** The strategy that decides what a drop target is, for example `list()` or `grid()`. */
	strategy: Strategy<TPlace>
	/** The item types, or a check, that this container accepts. It accepts every item by default. */
	accepts?: boolean | string | readonly string[] | ((check: AcceptCheck) => boolean)
	/**
	 * Tells if a user can drag an item of this container. `'inside'` keeps the item in this
	 * container. The default is `true`.
	 */
	canDrag?: DragPermission | ((check: DragCheck) => DragPermission)
	/**
	 * Tells if the item can drop at a place of this container. The start place of the item always
	 * passes.
	 */
	canDrop?: (check: DropCheck<TPlace>) => boolean
	/**
	 * Gives the target where the item goes, wherever the drag is in this container. `null` lets the
	 * pointer and the keyboard decide.
	 */
	placeAt?: (check: PlaceCheck<TPlace>) => TPlace | null
	/** Turns the container off. Nothing drops into it, and its items do not drag. */
	disabled?: boolean
	/** The data that the container carries. */
	data?: ContainerData
	/** Replaces the collision algorithm that finds the container under the pointer. */
	collision?: CollisionAlgorithm
	/**
	 * What the ghost does when the place of a drop is outside the visible part of this container.
	 * The default is `auto`.
	 */
	offscreen?: Offscreen
	/** Runs when an item drops into this container. */
	ondrop?: (event: {
		readonly item: ItemInfo
		readonly from: DropFrom
		readonly to: ContainerRef & { readonly place: TPlace }
	}) => void
	children?: Snippet
}
