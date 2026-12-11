import type { Point, Rect, Size, Vector } from './geometry'
import type { ReadonlySignal, Signal } from './state'
import { computed, signal } from './state'
import type { StrategySession } from './strategy'
import type { ContainerId, ItemId, ItemInfo, Placement } from './types'

export type OperationStatus = 'dragging' | 'dropping' | 'cancelling' | 'done'

/** The container and the strategy target that the drag is over. */
export interface Over {
	readonly containerId: ContainerId
	readonly place: unknown
}

export interface OperationInit {
	item: ItemInfo
	originContainerId: ContainerId
	sessions: ReadonlyMap<ContainerId, StrategySession>
	pointer: Point
	rect: Rect
}

/** State of one drag, from start to drop or cancel. */
export class DragOperation {
	readonly item: ItemInfo
	readonly originContainerId: ContainerId
	readonly #sessions: Map<ContainerId, StrategySession>
	/** Viewport rect of the item when the drag started. */
	readonly initialRect: Rect

	readonly status: Signal<OperationStatus> = signal('dragging')
	readonly pointer: Signal<Point>
	/** Viewport position of the ghost, after modifiers. */
	readonly position: Signal<Point>
	readonly over: Signal<Over | null> = signal(null)
	/** Changes when the layout moves, for example on scroll. Derived values read it. */
	readonly layout: Signal<number> = signal(0)
	/** Viewport rect that cuts the ghost. `null` means no cut. */
	readonly clip: Signal<Rect | null> = signal(null)

	/** Offsets of the items that move away, for all containers. */
	readonly displacement: ReadonlySignal<ReadonlyMap<ItemId, Vector>>
	/** Where the item will go in the container that the drag is over. */
	readonly placement: ReadonlySignal<Placement | null>
	/** Size of the ghost. It follows the placement, or keeps the start size. */
	readonly size: ReadonlySignal<Size>

	constructor(init: OperationInit) {
		this.item = init.item
		this.originContainerId = init.originContainerId
		this.#sessions = new Map(init.sessions)
		this.initialRect = init.rect
		this.pointer = signal(init.pointer)
		this.position = signal({ x: init.rect.x, y: init.rect.y })

		this.displacement = computed(() => {
			this.trackLayout()
			const merged = new Map<ItemId, Vector>()
			for (const [containerId, session] of this.sessions) {
				for (const [id, offset] of session.displacement(this.targetIn(containerId))) {
					merged.set(id, offset)
				}
			}
			return merged
		})

		this.placement = computed(() => {
			this.trackLayout()
			const over = this.over.value
			if (!over) return null
			return this.sessions.get(over.containerId)?.placement(over.place) ?? null
		})

		this.size = computed(() => {
			const placed = this.placement.value
			if (placed) return { width: placed.rect.width, height: placed.rect.height }
			return { width: this.initialRect.width, height: this.initialRect.height }
		})
	}

	get sessions(): ReadonlyMap<ContainerId, StrategySession> {
		return this.#sessions
	}

	/** Adds a container that appears while the drag runs. */
	addSession(containerId: ContainerId, session: StrategySession): void {
		this.#sessions.get(containerId)?.dispose()
		this.#sessions.set(containerId, session)
		this.layout.value++
	}

	/** Removes a container that goes away while the drag runs. */
	removeSession(containerId: ContainerId): void {
		const session = this.#sessions.get(containerId)
		if (!session || containerId === this.originContainerId) return
		this.#sessions.delete(containerId)
		session.dispose()
		if (this.over.peek()?.containerId === containerId) this.over.value = null
		this.layout.value++
	}

	/** Returns the target in `containerId`, or `null` when the drag is over another container. */
	targetIn(containerId: ContainerId): unknown {
		const over = this.over.value
		return over?.containerId === containerId ? over.place : null
	}

	/** Reads `layout`, so the calling effect runs again when the layout moves. */
	trackLayout(): number {
		return this.layout.value
	}

	dispose(): void {
		for (const session of this.sessions.values()) session.dispose()
	}
}
