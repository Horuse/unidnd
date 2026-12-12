import type { CollisionAlgorithm, Direction, DragOperation, Modifier, Point } from '@unidnd/core'
import { DragManager } from '@unidnd/core'

import type { Tween } from './animate'
import type { AnimationConfig, ResolvedAnimationConfig } from './animation/config'
import { mergeAnimation, resolveAnimationConfig } from './animation/config'
import { DomAnimator } from './animator'
import { mountDebugZones } from './debug'
import type { DomContainerOptions, DomItem } from './entities'
import { DomContainer } from './entities'
import { canUseDom } from './measure'
import type { Offscreen, ResolvedOffscreen } from './offscreen'
import { resolveOffscreen } from './offscreen'
import { autoScroll } from './plugins/auto-scroll'
import type { Plugin } from './plugins/types'
import { keyboardSensor } from './sensors/keyboard'
import { pointerSensor } from './sensors/pointer'
import type { InputMode, Sensor, SensorControls, StartInput } from './sensors/types'
import { defaultVisuals } from './slots'
import type { Mount, SlotContext, Visuals } from './visuals'

export interface DomDndOptions {
	collision?: CollisionAlgorithm
	modifiers?: Modifier[]
	sensors?: Sensor[]
	/** Timing of the built-in animations. */
	animation?: AnimationConfig
	/**
	 * What the ghost does when its place is outside the visible part of a scroll container. A
	 * `Draggable` or a container can set its own value. The default is `auto`.
	 */
	offscreen?: Offscreen
	/** Extensions of the drag. The default is `[autoScroll()]`. A list that you give replaces it. */
	plugins?: Plugin[]
	/**
	 * Replaces a visual part of the drag. A slot that you leave out keeps the default. A slot set
	 * to `false` is off, and the adapter draws it.
	 */
	visuals?: Partial<Visuals>
	/**
	 * Waits until the framework updates the DOM after the drop event. The default waits two
	 * microtasks.
	 */
	afterDrop?: () => Promise<void>
	/** Applies the pending DOM updates of the framework at once. Used by `animateLayout`. */
	flush?: () => void
}

export interface AnimateLayoutOptions {
	/** Ids of the items to animate. The default is every item except the dragged one. */
	items?: string[]
	/** Copies the classes that an item lost, so class-driven styles change with the movement. */
	morph?: boolean
	duration?: number
	easing?: string
}

export interface AnimateItemOptions {
	/** The destination. `target` is the target of the strategy, for example `{ index: 0 }`. */
	to: { containerId: string; place: unknown }
	/** `drop` (default) flies like a drop. `return` flies like a cancelled drag. */
	style?: 'drop' | 'return'
	/** Runs the `drop` or `dragend` events at the end. */
	emitEvents?: boolean
}

function nextFrame(): Promise<void> {
	return new Promise((resolve) => {
		requestAnimationFrame(() => {
			resolve()
		})
	})
}

/** Connects a `DragManager` to the DOM: sensors, transforms, ghost, auto scroll and animations. */
export class DomDnd implements SensorControls {
	readonly manager: DragManager
	readonly #animator: DomAnimator
	#config: ResolvedAnimationConfig
	#animationSource: AnimationConfig | undefined
	readonly #sensors: Sensor[]
	readonly #containers = new Map<string, DomContainer>()
	readonly #disposers = new Map<DomContainer, () => void>()
	#mode: InputMode = 'pointer'
	#scripted = false
	#cleanup: (() => void)[] = []
	readonly #pluginCleanup: (() => void)[] = []
	readonly #moveListeners = new Set<(pointer: Point) => void>()
	#flight: Tween | null = null
	#layoutRuns = false
	#ending: Promise<void> | null = null
	#savedScroll: { element: HTMLElement; top: number; left: number }[] = []
	/** The visual parts of a drag. Change a slot before the drag starts. */
	readonly visuals: Visuals
	/** Applies the pending DOM updates of the framework at once. */
	flush: (() => void) | undefined
	/** Waits until the framework updates the DOM after a drop. */
	afterDrop: (() => Promise<void>) | undefined
	readonly #offscreenDefault: Offscreen | undefined

	constructor(options: DomDndOptions = {}) {
		this.visuals = { ...defaultVisuals, ...options.visuals }
		this.flush = options.flush
		this.#offscreenDefault = options.offscreen
		this.afterDrop = options.afterDrop
		this.#animationSource = options.animation
		this.#config = resolveAnimationConfig(options.animation)
		this.#animator = new DomAnimator({
			visuals: this.visuals,
			timing: () => this.#config,
			context: (operation) => this.#context(operation),
			offscreen: (itemId, containerId) => this.#offscreen(itemId, containerId),
			register: (cleanup) => {
				this.#cleanup.push(cleanup)
			}
		})
		this.#sensors = options.sensors ?? [pointerSensor(), keyboardSensor()]
		this.manager = new DragManager({
			collision: options.collision,
			modifiers: options.modifiers,
			animator: this.#animator,
			containersAt: (point) => this.#containersAt(point)
		})
		this.manager.events.on('drop', (event) => {
			this.#keepScroll([event.from.containerId, event.to.containerId])
		})
		this.manager.events.on('dragstart', ({ operation }) => {
			this.#begin(operation)
		})
		this.manager.events.on('dragover', ({ operation }) => {
			if (this.#mode === 'keyboard') this.#flyToPlacement(operation)
		})
		this.manager.events.on('dragend', () => {
			void this.#end()
		})
		for (const plugin of options.plugins ?? [autoScroll()])
			this.#pluginCleanup.push(plugin(this))
	}

	/** The input mode of the current or last drag. */
	get mode(): InputMode {
		return this.#mode
	}

	/** Calls `listener` on each pointer move of a drag. Returns a function that removes it. */
	onMove(listener: (pointer: Point) => void): () => void {
		this.#moveListeners.add(listener)
		return () => {
			this.#moveListeners.delete(listener)
		}
	}

	/**
	 * Applies a change of the layout and moves the items from their old place to the new one.
	 * `applyState` changes the data of the adapter.
	 */
	async animateLayout(
		applyState: () => void | Promise<void>,
		options: AnimateLayoutOptions = {}
	): Promise<void> {
		if (this.#layoutRuns) throw new Error('[unidnd] Another layout animation runs')
		this.#layoutRuns = true
		try {
			const { duration, easing } = this.#config.layout
			const dragged = this.manager.operation.peek()?.item.id
			const chosen = options.items
			const items = [...this.#containers.values()]
				.flatMap((c) => Array.from(c.items.values()))
				.filter((i) => (chosen ? chosen.includes(i.id) : i.id !== dragged))
			const apply = async () => {
				await applyState()
				this.flush?.()
				if (this.#ending) await this.#ending
			}
			const { layout } = this.visuals
			if (!layout) {
				await apply()
				return
			}
			await layout({
				items,
				current: () => this.#itemsById(items.map((i) => i.id)),
				apply,
				morph: options.morph === true,
				timing: { duration: options.duration ?? duration, easing: options.easing ?? easing }
			})
		} finally {
			this.#layoutRuns = false
		}
	}

	/** Flies an item to a place without a pointer, with the animation of a drop or a return. */
	async animateItem(itemId: string, options: AnimateItemOptions): Promise<void> {
		if (this.isDragging()) throw new Error('[unidnd] Cannot animate while a drag runs')
		const item = this.#findItem(itemId)
		if (!item) throw new Error(`[unidnd] Item "${itemId}" is not in a container`)
		const r = item.content.getBoundingClientRect()
		const rect = { x: r.left, y: r.top, width: r.width, height: r.height }
		const started = this.manager.start(
			{ itemId, pointer: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, rect },
			{ silent: true }
		)
		if (!started) throw new Error(`[unidnd] Item "${itemId}" cannot start`)
		this.#mode = 'pointer'
		this.#scripted = true
		try {
			this.#begin(started)
			this.manager.moveTo(options.to.containerId, options.to.place, { silent: true })
			await nextFrame()
			const drop = (options.style ?? 'drop') === 'drop'
			this.#flight?.cancel()
			if (options.emitEvents === true) {
				if (drop) await this.manager.drop()
				else await this.manager.cancel()
				return
			}
			if (drop) await this.#animator.drop(started, started.placement.peek())
			else await this.#animator.cancel(started)
			this.manager.discard()
			await this.#end()
		} finally {
			this.#scripted = false
		}
	}

	#itemsById(ids: string[]): DomItem[] {
		return ids.flatMap((id) => {
			const item = this.#findItem(id)
			return item ? [item] : []
		})
	}

	/** The timing of the built-in animations. */
	get animation(): ResolvedAnimationConfig {
		return this.#config
	}

	/** Changes the timing of the built-in animations. Omitted values keep their current value. */
	setAnimation(config: AnimationConfig = {}): void {
		this.#animationSource = mergeAnimation(this.#animationSource, config)
		this.#config = resolveAnimationConfig(this.#animationSource)
	}

	addContainer<TPlace>(options: DomContainerOptions<TPlace>): DomContainer {
		// A container gets its rules only with places of its own strategy.
		// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
		const container = new DomContainer(options as DomContainerOptions)
		container.animation = () => this.#config
		container.onElement = () => {
			this.manager.joinDrag(container.id)
		}
		this.#containers.set(container.id, container)
		const off = this.manager.registerContainer(container)
		const remove = () => {
			off()
			container.release()
			if (this.#containers.get(container.id) === container)
				this.#containers.delete(container.id)
		}
		this.#disposers.set(container, remove)
		return container
	}

	removeContainer(container: DomContainer): void {
		this.#disposers.get(container)?.()
		this.#disposers.delete(container)
	}

	/** Adds `item` to `container` and starts its sensors. Returns a function that removes it. */
	addItem(container: DomContainer, item: DomItem): () => void {
		const leave = container.addItem(item)
		const off = this.manager.registerItem(item)
		item.mark()
		const detach = this.#sensors.map((sensor) => sensor.attach(item, this))
		return () => {
			for (const d of detach) d()
			off()
			leave()
			item.release()
		}
	}

	start({ item, pointer, rect, mode }: StartInput): boolean {
		this.#mode = mode
		return this.manager.start({ itemId: item.id, pointer, rect }) !== null
	}

	move(pointer: Point, position: Point): void {
		this.manager.move(pointer, position)
		for (const listener of this.#moveListeners) listener(pointer)
	}

	navigate(direction: Direction): void {
		if (this.manager.navigate(direction)) return
		const operation = this.manager.operation.peek()
		if (!operation) return
		const id = operation.over.peek()?.containerId ?? operation.originContainerId
		if (operation.sessions.get(id)?.leavesContainer?.(direction) === true) {
			this.#navigateAcross(operation, id, direction)
		}
	}

	drop(): void {
		this.#flight?.cancel()
		if (this.#mode === 'pointer') this.manager.refresh()
		void this.manager.drop()
	}

	cancel(): void {
		this.#flight?.cancel()
		void this.manager.cancel()
	}

	isDragging(): boolean {
		return this.manager.operation.peek() !== null
	}

	destroy(): void {
		this.manager.destroy()
		this.#teardown()
		for (const fn of this.#pluginCleanup.splice(0)) fn()
		this.#containers.clear()
	}

	#offscreen(itemId: string, containerId: string | undefined): ResolvedOffscreen {
		const container = containerId === undefined ? undefined : this.#containers.get(containerId)
		return resolveOffscreen(
			this.#findItem(itemId)?.options.offscreen,
			container?.options.offscreen,
			this.#offscreenDefault
		)
	}

	#context(operation: DragOperation): SlotContext {
		return {
			operation,
			dragged: this.#findItem(operation.item.id),
			containers: this.#containers,
			config: () => this.#config
		}
	}

	#begin(operation: DragOperation): void {
		if (!canUseDom()) return
		const context = this.#context(operation)
		const slots: (Mount | false)[] = [
			this.visuals.source,
			this.visuals.displace,
			this.visuals.grow,
			this.visuals.page,
			this.visuals.ghost,
			this.visuals.placeholder
		]
		for (const mount of slots) if (mount) this.#cleanup.push(mount(context))
		this.#cleanup.push(mountDebugZones(context))

		const onScroll = () => {
			const active = this.manager.operation.peek()
			if ((this.#scripted || this.#mode === 'keyboard') && active) active.layout.value++
			else this.manager.refresh()
		}
		window.addEventListener('scroll', onScroll, { capture: true, passive: true })
		window.addEventListener('resize', onScroll)
		this.#cleanup.push(() => {
			window.removeEventListener('scroll', onScroll, { capture: true })
			window.removeEventListener('resize', onScroll)
		})
	}

	#end(): Promise<void> {
		const finish = async () => {
			await (this.afterDrop?.() ?? Promise.resolve().then(() => Promise.resolve()))
			this.#restoreScroll()
			this.#teardown()
		}
		const ending = finish().finally(() => {
			if (this.#ending === ending) this.#ending = null
		})
		this.#ending = ending
		return ending
	}

	#teardown(): void {
		for (const fn of this.#cleanup) fn()
		this.#cleanup = []
	}

	/**
	 * Moves the drag to the nearest container in the direction of the key. The item goes to the
	 * place that is closest to the current place along the other axis.
	 */
	#navigateAcross(operation: DragOperation, currentId: string, direction: Direction): void {
		const horizontal = direction === 'left' || direction === 'right'
		const forward = direction === 'down' || direction === 'right'
		const candidates = [...this.#containers.values()]
			.filter((c) => {
				return (
					c.ready() &&
					c.options.disabled !== true &&
					c.options.strategy.keyboardAcross !== false &&
					operation.sessions.has(c.id)
				)
			})
			.map((container) => ({ container, rect: container.element.getBoundingClientRect() }))
			.toSorted((a, b) => (horizontal ? a.rect.left - b.rect.left : a.rect.top - b.rect.top))
		const index = candidates.findIndex((c) => c.container.id === currentId)
		if (index === -1) return
		const place = operation.placement.peek()?.rect ?? operation.initialRect
		const reference = horizontal ? place.y + place.height / 2 : place.x + place.width / 2
		const step = forward ? 1 : -1
		for (let i = index + step; i >= 0 && i < candidates.length; i += step) {
			const id = candidates[i]?.container.id
			const session = id === undefined ? undefined : operation.sessions.get(id)
			if (id === undefined || !session) continue
			let best: { place: unknown; distance: number } | null = null
			for (const zone of session.zones()) {
				if (!this.manager.canMoveTo(id, zone.place)) continue
				const rect = session.placement(zone.place)?.rect ?? zone.rect
				const center = horizontal ? rect.y + rect.height / 2 : rect.x + rect.width / 2
				const distance = Math.abs(center - reference)
				if (best === null || distance < best.distance)
					best = { place: zone.place, distance }
			}
			if (best) {
				this.manager.moveTo(id, best.place)
				return
			}
		}
	}

	/**
	 * Flies the ghost to the new placement after a key press. A new key press replaces the flight
	 * that runs. The flight starts one frame later, so the layout is current when it measures.
	 */
	#flyToPlacement(operation: DragOperation): void {
		this.#flight?.cancel()
		const over = operation.over.peek()
		requestAnimationFrame(() => {
			if (operation.status.peek() !== 'dragging' || operation.over.peek() !== over) return
			const placed = operation.placement.peek()
			const { fly } = this.visuals
			if (!placed || !over || !fly) return
			this.#flight = fly(this.#context(operation), {
				kind: 'keyboard',
				to: () => operation.placement.peek()?.rect ?? placed.rect,
				timing: this.#config.keyboardFlight,
				containerId: over.containerId,
				offscreen: this.#offscreen(operation.item.id, over.containerId)
			})
		})
	}

	/**
	 * The browser can move the scroll position of a container when its content changes after a
	 * drop. This saves both positions now and restores them when `afterDrop` ends, so after the
	 * adapter updates the DOM.
	 */
	#keepScroll(ids: string[]): void {
		if (!canUseDom()) return
		this.#savedScroll = []
		for (const id of new Set(ids)) {
			const container = this.#containers.get(id)
			if (!container?.ready() || container.options.strategy.virtualized === true) continue
			const { element } = container
			this.#savedScroll.push({ element, top: element.scrollTop, left: element.scrollLeft })
		}
	}

	#restoreScroll(): void {
		for (const { element, top, left } of this.#savedScroll) {
			element.scrollTop = top
			element.scrollLeft = left
		}
		this.#savedScroll = []
	}

	/** The ids of the containers under a point, the topmost and the innermost first. */
	#containersAt(point: Point): string[] {
		if (!canUseDom() || typeof document.elementsFromPoint !== 'function') return []
		const byElement = new Map<Element, string>()
		for (const container of this.#containers.values()) {
			if (container.ready()) byElement.set(container.element, container.id)
		}
		const ids: string[] = []
		for (const element of document.elementsFromPoint(point.x, point.y)) {
			for (let node: Element | null = element; node; node = node.parentElement) {
				const id = byElement.get(node)
				if (id === undefined) continue
				if (!ids.includes(id)) ids.push(id)
				break
			}
		}
		return ids
	}

	#findItem(id: string): DomItem | undefined {
		for (const container of this.#containers.values()) {
			const item = container.items.get(id)
			if (item) return item
		}
		return undefined
	}
}
