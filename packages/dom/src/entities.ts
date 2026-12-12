import type {
	AcceptCheck,
	CollisionAlgorithm,
	Container,
	ContainerId,
	DragCheck,
	DragPermission,
	DropCheck,
	Item,
	ItemId,
	PlaceCheck,
	Rect,
	Strategy
} from '@unidnd/core'

import type { ResolvedAnimationConfig } from './animation/config'
import { DEFAULT_ANIMATION_CONFIG } from './animation/config'
import { viewportRect } from './measure'
import type { Offscreen } from './offscreen'

export interface DomItemOptions {
	id: ItemId
	/** The layout element. It must not get transforms. */
	element: HTMLElement
	/** The element that moves. The default is `element`'s first child, or `element`. */
	content?: HTMLElement
	/** The element that starts a drag. The default is `content`. */
	handle?: HTMLElement
	/** The position of the item in its container. A list and a grid need it. */
	index?: number
	type?: string
	data?: Record<string, unknown>
	disabled?: boolean
	offscreen?: Offscreen
}

export interface DomItemSettings {
	index: number | undefined
	type: string | undefined
	data: Record<string, unknown> | undefined
	disabled: boolean
	/** Overrides the setting of the container and of the provider for this item. */
	offscreen?: Offscreen
}

/** A draggable item that has DOM elements. Adapters change `options` when props change. */
export class DomItem implements Item {
	readonly id: ItemId
	element: HTMLElement
	content: HTMLElement
	handle: HTMLElement
	options: DomItemSettings
	container: DomContainer | null = null
	#marked: HTMLElement | undefined

	constructor(options: DomItemOptions) {
		if (options.index !== undefined && !Number.isInteger(options.index))
			throw new TypeError(
				`[unidnd] The "index" of the item "${options.id}" must be an integer`
			)
		this.id = options.id
		this.element = options.element
		const first = options.element.firstElementChild
		this.content = options.content ?? (first instanceof HTMLElement ? first : options.element)
		this.handle = options.handle ?? this.content
		this.options = {
			index: options.index,
			type: options.type,
			data: options.data,
			disabled: options.disabled ?? false,
			offscreen: options.offscreen
		}
	}

	/** The position in the container. It is 0 when the item has no `index`. */
	get index(): number {
		return this.options.index ?? 0
	}

	get type(): string | undefined {
		return this.options.type
	}

	get data(): Record<string, unknown> | undefined {
		return this.options.data
	}

	/** Sets `data-unidnd-item` on the content element, unless the element already has it. */
	mark(): void {
		if (ITEM_ATTRIBUTE in this.content.dataset) return
		this.content.dataset[ITEM_ATTRIBUTE] = this.id
		this.#marked = this.content
	}

	/** Removes the item attribute that `mark` set. */
	release(): void {
		this.#marked?.removeAttribute(ITEM_ATTRIBUTE_NAME)
		this.#marked = undefined
	}

	containerId(): ContainerId {
		return this.container?.id ?? ''
	}

	#dragCheck(container: DomContainer): DragCheck {
		// The strategies of the user add the `kind` types, so the item cannot know them.
		// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
		return {
			item: { id: this.id, type: this.options.type, data: this.options.data },
			from: {
				kind: container.options.strategy.kind,
				containerId: container.id,
				place: null,
				data: container.options.data
			}
		} as DragCheck
	}

	/** `true` when the item or its container does not let a user drag it. */
	disabled(): boolean {
		const container = this.container
		if (this.options.disabled || !container) return this.options.disabled
		return (
			container.options.disabled === true ||
			container.canDrag(this.#dragCheck(container)) === false
		)
	}
}

export interface DomContainerOptions<TPlace = unknown> {
	id: ContainerId
	/**
	 * The container element. An adapter can set `DomContainer.element` later, before the first
	 * drag.
	 */
	element?: HTMLElement
	strategy: Strategy<TPlace>
	data?: Record<string, unknown>
	disabled?: boolean
	/** What the container accepts. Omit it to accept all items. */
	accepts?: boolean | string | readonly string[] | ((check: AcceptCheck) => boolean)
	/** Tells if a user can drag an item of this container. The default is `true`. */
	canDrag?: DragPermission | ((check: DragCheck) => DragPermission)
	/** Tells if the item can drop at a place. The start place of the item always passes. */
	canDrop?: (check: DropCheck<TPlace>) => boolean
	/** Gives the target where the item goes. `null` lets the pointer and the keyboard decide. */
	placeAt?: (check: PlaceCheck<TPlace>) => TPlace | null
	collision?: CollisionAlgorithm
	/** What the ghost does when its place is outside the visible part of a scroll container. */
	offscreen?: Offscreen
}

const CONTAINER_ATTRIBUTE = 'unidndContainer'
const ITEM_ATTRIBUTE = 'unidndItem'
const ITEM_ATTRIBUTE_NAME = 'data-unidnd-item'
const CONTAINER_ATTRIBUTE_NAME = 'data-unidnd-container'

/** A drop container that has a DOM element. Adapters change `options` when props change. */
export class DomContainer implements Container {
	readonly id: ContainerId
	#element: HTMLElement | undefined
	#marked: HTMLElement | undefined
	/** Runs when the element is set. `DomDnd` uses it to add the container to a drag. */
	onElement: (() => void) | undefined
	options: Omit<DomContainerOptions, 'id' | 'element'>
	readonly items = new Map<ItemId, DomItem>()
	/** Timing of the animations. `DomDnd` sets it when the container is added. */
	animation: () => ResolvedAnimationConfig = () => DEFAULT_ANIMATION_CONFIG

	constructor(options: DomContainerOptions) {
		this.id = options.id
		if (options.element) this.element = options.element
		const { id: _id, element: _element, ...rest } = options
		this.options = rest
	}

	get data(): Record<string, unknown> | undefined {
		return this.options.data
	}

	get element(): HTMLElement {
		if (!this.#element) throw new Error(`The container "${this.id}" has no element`)
		return this.#element
	}

	set element(value: HTMLElement) {
		if (this.#element !== value) this.release()
		this.#element = value
		if (!(CONTAINER_ATTRIBUTE in value.dataset)) {
			value.dataset[CONTAINER_ATTRIBUTE] = this.id
			this.#marked = value
		}
		this.onElement?.()
	}

	/** Removes the container attribute that this container set on its element. */
	release(): void {
		this.#marked?.removeAttribute(CONTAINER_ATTRIBUTE_NAME)
		this.#marked = undefined
	}

	ready(): boolean {
		return this.#element !== undefined
	}

	strategy(): Strategy {
		return this.options.strategy
	}

	disabled(): boolean {
		return this.options.disabled === true
	}

	accepts(check: AcceptCheck): boolean {
		const { item } = check
		const rule = this.options.accepts
		if (rule === undefined) return true
		if (typeof rule === 'boolean') return rule
		if (typeof rule === 'function') return rule(check)
		if (item.type === undefined) return false
		return typeof rule === 'string' ? rule === item.type : rule.includes(item.type)
	}

	canDrag(check: DragCheck): DragPermission {
		const rule = this.options.canDrag
		return (typeof rule === 'function' ? rule(check) : rule) ?? true
	}

	canDrop(check: DropCheck): boolean {
		return this.options.canDrop?.(check) ?? true
	}

	placeAt(check: PlaceCheck): unknown {
		return this.options.placeAt?.(check) ?? null
	}

	collision(): CollisionAlgorithm | undefined {
		return this.options.collision
	}

	bounds(): Rect | null {
		return viewportRect(this.element)
	}

	/** Throws when an item has no `index`. Strategies that order items call it. */
	requireIndexes(kind: string): void {
		for (const item of this.items.values()) {
			if (item.options.index === undefined) {
				throw new TypeError(
					`[unidnd] The item "${item.id}" needs an "index" in a ${kind} container "${this.id}"`
				)
			}
		}
	}

	/** Items sorted by index. */
	sortedItems(): DomItem[] {
		return [...this.items.values()].toSorted((a, b) => a.index - b.index)
	}

	addItem(item: DomItem): () => void {
		this.items.set(item.id, item)
		item.container = this
		return () => {
			if (this.items.get(item.id) === item) this.items.delete(item.id)
			if (item.container === this) item.container = null
		}
	}
}

/** Returns the dom container of a strategy context, or throws when the adapter did not use one. */
export function asDomContainer(container: Container): DomContainer {
	if (container instanceof DomContainer) return container
	throw new Error(`[unidnd] Container "${container.id}" is not a DomContainer`)
}
