import type { CollisionAlgorithm, Zone } from './collision'
import { centerPoint } from './collision'
import { Emitter } from './events'
import type { Point, Rect } from './geometry'
import type { Modifier } from './modifiers'
import type { Over } from './operation'
import { DragOperation } from './operation'
import type { Signal } from './state'
import { batch, signal } from './state'
import type {
	DropCheck,
	DropDestination,
	DropSource,
	PlaceCheck,
	StrategySession
} from './strategy'
import type {
	Container,
	ContainerId,
	Direction,
	Item,
	ItemId,
	ItemInfo,
	Leave,
	Placement
} from './types'

export interface DropEvent {
	readonly item: ItemInfo
	readonly source: DropSource & {
		readonly containerId: ContainerId
		/** The `data` of the origin container. */
		readonly data: Readonly<Record<string, unknown>> | undefined
	}
	readonly target: DropDestination & {
		readonly containerId: ContainerId
		/** The `data` of the target container. */
		readonly data: Readonly<Record<string, unknown>> | undefined
	}
}

export interface DndEvents {
	dragstart: { readonly operation: DragOperation }
	dragover: { readonly operation: DragOperation; readonly over: Over | null }
	beforedrop: DropEvent
	beforecancel: { readonly operation: DragOperation }
	drop: DropEvent
	dragend: { readonly operation: DragOperation; readonly drop: DropEvent | null }
}

/** Moves the ghost at the end of a drag. The dom package gives the implementation. */
export interface Animator {
	drop(operation: DragOperation, placement: Placement | null): Promise<void>
	cancel(operation: DragOperation): Promise<void>
	/** Closes the gap that the item leaves in its origin container. */
	leave?(operation: DragOperation, leave: Leave): Promise<void>
}

export interface StartInput {
	itemId: ItemId
	pointer: Point
	/** Viewport rect of the item. */
	rect: Rect
}

export interface ManagerOptions {
	collision?: CollisionAlgorithm
	modifiers?: Modifier[]
	animator?: Animator
	/** Receives the error of an event listener. The default reports it with `reportError`. */
	onError?: (error: unknown) => void
	/**
	 * Returns the ids of the containers under a point, the topmost first. The manager asks these
	 * containers first, so a container above another one wins. The others follow in the order of
	 * their registration.
	 */
	containersAt?: (point: Point) => readonly ContainerId[]
}

/** Holds the registered items and containers and runs one drag at a time. */
export class DragManager {
	readonly events: Emitter<DndEvents>
	readonly operation: Signal<DragOperation | null> = signal(null)

	collision: CollisionAlgorithm
	modifiers: Modifier[]
	animator: Animator | undefined
	containersAt: ((point: Point) => readonly ContainerId[]) | undefined

	readonly #items = new Map<ItemId, Item>()
	readonly #containers = new Map<ContainerId, Container>()

	constructor(options: ManagerOptions = {}) {
		this.events = new Emitter<DndEvents>(options.onError)
		this.collision = options.collision ?? centerPoint
		this.modifiers = options.modifiers ?? []
		this.animator = options.animator
		this.containersAt = options.containersAt
	}

	registerItem(item: Item): () => void {
		this.#items.set(item.id, item)
		return () => {
			if (this.#items.get(item.id) === item) this.#items.delete(item.id)
		}
	}

	registerContainer(container: Container): () => void {
		this.#containers.set(container.id, container)
		this.#joinDrag(container)
		return () => {
			if (this.#containers.get(container.id) === container) {
				this.#containers.delete(container.id)
				this.#active()?.removeSession(container.id)
			}
		}
	}

	getItem(id: ItemId): Item | undefined {
		return this.#items.get(id)
	}

	getContainer(id: ContainerId): Container | undefined {
		return this.#containers.get(id)
	}

	/** Starts a drag. Returns `null` when the item is not known or is disabled, or a drag is active. */
	start(input: StartInput, silent = false): DragOperation | null {
		if (this.operation.peek()) return null
		const item = this.#items.get(input.itemId)
		if (!item || item.disabled()) return null

		const originContainerId = item.containerId()
		const info: ItemInfo = { id: item.id, type: item.type, data: item.data }
		const origins = this.#containers.get(originContainerId)
		if (origins?.disabled() || origins?.canDrag?.(info) === false) return null
		const sessions = new Map<ContainerId, StrategySession>()
		for (const container of this.#containers.values()) {
			const session = this.#sessionFor(container, info, input.rect, originContainerId)
			if (session) sessions.set(container.id, session)
		}

		const operation = new DragOperation({
			item: info,
			originContainerId,
			sessions,
			pointer: input.pointer,
			rect: input.rect
		})
		const origin = sessions.get(originContainerId)?.origin() ?? null
		if (origin !== null)
			operation.over.value = { containerId: originContainerId, target: origin }
		this.operation.value = operation
		if (!silent) this.events.emit('dragstart', { operation })
		return operation
	}

	/** Moves the drag. `position` is the ghost position before modifiers. */
	move(pointer: Point, position: Point): void {
		const operation = this.#active()
		if (!operation) return
		const bounds = this.#containers.get(operation.originContainerId)?.bounds() ?? null
		let next = position
		for (const modifier of this.modifiers) {
			next = modifier({
				position: next,
				initial: operation.initialRect,
				ghost: operation.size.peek(),
				bounds
			})
		}
		batch(() => {
			operation.pointer.value = pointer
			operation.position.value = next
		})
		this.#resolveOver(operation)
	}

	/**
	 * Selects the target again with the last pointer. Call it when zones move, for example on
	 * scroll.
	 */
	refresh(): void {
		const operation = this.#active()
		if (!operation) return
		batch(() => {
			operation.layout.value++
			this.#resolveOver(operation)
		})
	}

	/** Moves the drag one step with the keyboard. */
	navigate(direction: Direction): boolean {
		const operation = this.#active()
		if (!operation) return false
		const over = operation.over.peek()
		const containerId = over?.containerId ?? operation.originContainerId
		const session = operation.sessions.get(containerId)
		if (!session) return false
		const current = over?.containerId === containerId ? over.target : null
		const pinned = this.#pinned(operation, containerId)
		if (pinned !== null) {
			if (current !== null && session.equals(current, pinned)) return false
			if (!this.#allows(operation, containerId, pinned)) return false
			this.#setOver(operation, { containerId, target: pinned })
			return true
		}
		let next = session.navigate(current, direction)
		for (let step = 0; next !== null && !this.#allows(operation, containerId, next); step++) {
			if (step >= session.zones().length) return false
			next = session.navigate(next, direction)
		}
		if (next === null) return false
		this.#setOver(operation, { containerId, target: next })
		return true
	}

	/** Sets the target without a pointer, for example to move the drag to another container. */
	moveTo(containerId: ContainerId, target: unknown, silent = false): void {
		const operation = this.#active()
		if (!operation?.sessions.has(containerId)) return
		const placed = this.#pinned(operation, containerId) ?? target
		if (!this.#allows(operation, containerId, placed)) return
		this.#setOver(operation, { containerId, target: placed }, silent)
	}

	/** Tells if `moveTo` accepts the target. The `canDrop` rule of the container decides. */
	canMoveTo(containerId: ContainerId, target: unknown): boolean {
		const operation = this.#active()
		if (!operation?.sessions.has(containerId)) return false
		const placed = this.#pinned(operation, containerId) ?? target
		return this.#allows(operation, containerId, placed)
	}

	/** Ends the drag at once, without animation or events. */
	discard(): void {
		const operation = this.operation.peek()
		if (!operation) return
		operation.status.value = 'done'
		operation.dispose()
		this.operation.value = null
	}

	/** Drops the item on the current target. Without a target, the drag is cancelled. */
	async drop(): Promise<void> {
		const operation = this.#active()
		if (!operation) return
		const over = operation.over.peek()
		const session = over ? operation.sessions.get(over.containerId) : undefined
		if (!over || !session) {
			await this.cancel()
			return
		}

		const origin = this.#containers.get(operation.originContainerId)
		const destination = this.#containers.get(over.containerId)
		// The strategies of the user add the `kind` types, so the manager cannot know them.
		// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
		const event = {
			item: operation.item,
			source: {
				kind: origin?.strategy().kind,
				containerId: operation.originContainerId,
				target: operation.sessions.get(operation.originContainerId)?.origin() ?? null,
				data: origin?.data
			},
			target: {
				kind: destination?.strategy().kind,
				containerId: over.containerId,
				result: session.result(over.target),
				data: destination?.data
			}
		} as DropEvent

		operation.status.value = 'dropping'
		this.events.emit('beforedrop', event)
		const leave =
			over.containerId === operation.originContainerId
				? null
				: (operation.sessions.get(operation.originContainerId)?.leave?.() ?? null)
		try {
			await Promise.all([
				this.animator?.drop(operation, operation.placement.peek()),
				leave ? this.animator?.leave?.(operation, leave) : undefined
			])
		} catch (error) {
			this.#finish(operation, null)
			throw error
		}
		this.events.emit('drop', event)
		this.#finish(operation, event)
	}

	/** Stops the drag and returns the item to its start place. */
	async cancel(): Promise<void> {
		const operation = this.#active()
		if (!operation) return
		operation.status.value = 'cancelling'
		this.events.emit('beforecancel', { operation })
		const origin = operation.sessions.get(operation.originContainerId)?.origin() ?? null
		operation.over.value =
			origin === null ? null : { containerId: operation.originContainerId, target: origin }
		try {
			await this.animator?.cancel(operation)
		} finally {
			this.#finish(operation, null)
		}
	}

	destroy(): void {
		const operation = this.operation.peek()
		if (operation) {
			operation.dispose()
			this.operation.value = null
		}
		this.events.clear()
		this.#items.clear()
		this.#containers.clear()
	}

	#sessionFor(
		container: Container,
		item: ItemInfo,
		rect: Rect,
		originContainerId: ContainerId
	): StrategySession | null {
		if (container.ready && !container.ready()) return null
		const isOrigin = container.id === originContainerId
		if (!isOrigin) {
			if (container.disabled() || !container.accepts(item)) return null
			if (this.#containers.get(originContainerId)?.canDrag?.(item) === 'inside') return null
		}
		return container.strategy().createSession({
			container,
			item,
			rect,
			originContainerId,
			isOrigin
		})
	}

	/**
	 * Gives a container that appears during a drag its own session. Call it again when a container
	 * that was not `ready` becomes ready.
	 */
	joinDrag(containerId: ContainerId): void {
		const container = this.#containers.get(containerId)
		if (container) this.#joinDrag(container)
	}

	#joinDrag(container: Container): void {
		const operation = this.#active()
		if (!operation || operation.sessions.has(container.id)) return
		if (container.ready && !container.ready()) return
		const session = this.#sessionFor(
			container,
			operation.item,
			operation.initialRect,
			operation.originContainerId
		)
		if (session) operation.addSession(container.id, session)
	}

	#active(): DragOperation | null {
		const operation = this.operation.peek()
		return operation?.status.peek() === 'dragging' ? operation : null
	}

	#finish(operation: DragOperation, drop: DropEvent | null): void {
		operation.status.value = 'done'
		operation.dispose()
		this.operation.value = null
		this.events.emit('dragend', { operation, drop })
	}

	#resolveOver(operation: DragOperation): void {
		const pointer = operation.pointer.peek()
		const size = operation.size.peek()
		const position = operation.position.peek()
		const ghost = { ...position, ...size }

		const tried = new Set<ContainerId>()
		const attempt = (containerId: ContainerId, session: StrategySession): boolean => {
			tried.add(containerId)
			const zones = this.#zones(operation, containerId, session).filter((zone) =>
				this.#allows(operation, containerId, zone.target)
			)
			if (zones.length === 0) return false
			const algorithm = this.#containers.get(containerId)?.collision() ?? this.collision
			const hit: Zone | null = algorithm({ zones, pointer, ghost })
			if (!hit) return false
			this.#setOver(operation, { containerId, target: hit.target })
			return true
		}

		for (const containerId of this.containersAt?.(pointer) ?? []) {
			const session = operation.sessions.get(containerId)
			if (session && !tried.has(containerId) && attempt(containerId, session)) return
		}
		for (const [containerId, session] of operation.sessions) {
			if (!tried.has(containerId) && attempt(containerId, session)) return
		}
		this.#setOver(operation, null)
	}

	/** The zones of a container. With a fixed place, the whole container is one zone. */
	#zones(
		operation: DragOperation,
		containerId: ContainerId,
		session: StrategySession
	): readonly Zone[] {
		const pinned = this.#pinned(operation, containerId)
		if (pinned === null) return session.zones()
		const rect = this.#containers.get(containerId)?.bounds()
		if (rect) return [{ containerId, target: pinned, rect }]
		return session.zones().map((zone) => Object.assign({}, zone, { target: pinned }))
	}

	/** The place that the `placeAt` rule of a container gives, or `null`. */
	#pinned(operation: DragOperation, containerId: ContainerId): unknown {
		const container = this.#containers.get(containerId)
		const session = operation.sessions.get(containerId)
		if (!container?.placeAt || !session) return null
		const target = container.placeAt(this.#check(operation)) ?? null
		return target === null ? null : (session.normalize?.(target) ?? target)
	}

	#check(operation: DragOperation): PlaceCheck {
		const source = this.#containers.get(operation.originContainerId)
		const target = operation.sessions.get(operation.originContainerId)?.origin() ?? null
		// The strategies of the user add the `kind` types, so the manager cannot know them.
		// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
		return {
			item: operation.item,
			source: {
				kind: source?.strategy().kind,
				containerId: operation.originContainerId,
				target
			}
		} as PlaceCheck
	}

	/** Applies the `canDrop` rule of a container. The start place of the item always passes. */
	#allows(operation: DragOperation, containerId: ContainerId, target: unknown): boolean {
		const container = this.#containers.get(containerId)
		const session = operation.sessions.get(containerId)
		if (!container?.canDrop || !session) return true
		const origin = session.origin()
		if (origin !== null && session.equals(origin, target)) return true
		// The strategies of the user add the `kind` types, so the manager cannot know them.
		// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
		return container.canDrop({
			...this.#check(operation),
			target: { kind: container.strategy().kind, containerId, target }
		} as DropCheck)
	}

	#setOver(operation: DragOperation, next: Over | null, silent = false): void {
		const current = operation.over.peek()
		if (sameOver(operation, current, next)) return
		operation.over.value = next
		if (!silent) this.events.emit('dragover', { operation, over: next })
	}
}

function sameOver(operation: DragOperation, a: Over | null, b: Over | null): boolean {
	if (a === null || b === null) return a === b
	if (a.containerId !== b.containerId) return false
	const session = operation.sessions.get(a.containerId)
	return session ? session.equals(a.target, b.target) : false
}
