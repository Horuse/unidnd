import type { Animator, DragOperation, Leave, Placement } from '@unidnd/core'

import type { Timing } from './motion'
import { NO_MOTION } from './motion'
import type { ResolvedOffscreen } from './offscreen'
import type { SlotContext, Visuals } from './visuals'

export interface AnimatorHost {
	readonly visuals: Visuals
	readonly timing: () => {
		drop: Timing
		return: Timing
		slotCollapse: Timing
	}
	context(operation: DragOperation): SlotContext
	/** The offscreen setting of the item, and of the container that `containerId` names. */
	offscreen(itemId: string, containerId: string | undefined): ResolvedOffscreen
	/** Runs `cleanup` when the drag has ended and the DOM is current. */
	register(cleanup: () => void): void
}

/** Runs the end of a drag through the `fly` and `collapse` slots of the visuals. */
export class DomAnimator implements Animator {
	readonly #host: AnimatorHost

	constructor(host: AnimatorHost) {
		this.#host = host
	}

	drop(operation: DragOperation, placement: Placement | null): Promise<void> {
		return this.#fly(
			operation,
			'drop',
			() =>
				placement
					? (operation.placement.peek()?.rect ?? placement.rect)
					: operation.initialRect,
			this.#host.timing().drop
		)
	}

	cancel(operation: DragOperation): Promise<void> {
		return this.#fly(
			operation,
			'cancel',
			() => operation.placement.peek()?.rect ?? operation.initialRect,
			this.#host.timing().return
		)
	}

	leave(operation: DragOperation, leave: Leave): Promise<void> {
		const { collapse } = this.#host.visuals
		if (!collapse) return Promise.resolve()
		const motion = collapse(
			this.#host.context(operation),
			leave,
			this.#host.timing().slotCollapse
		)
		this.#host.register(() => {
			motion.cancel()
		})
		return motion.finished
	}

	#fly(
		operation: DragOperation,
		kind: 'drop' | 'cancel',
		to: () => { x: number; y: number; width: number; height: number },
		timing: Timing
	): Promise<void> {
		const { fly } = this.#host.visuals
		if (!fly) return NO_MOTION.finished
		return fly(this.#host.context(operation), {
			kind,
			to,
			timing,
			containerId: operation.over.peek()?.containerId,
			offscreen: this.#host.offscreen(
				operation.item.id,
				kind === 'cancel' ? operation.originContainerId : operation.over.peek()?.containerId
			)
		}).finished
	}
}
