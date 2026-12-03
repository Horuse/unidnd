export interface Timing {
	/** In milliseconds. */
	duration: number
	/** A CSS timing function. */
	easing: string
}

/** A running motion. `finished` resolves when the motion ends or when `cancel` stops it. */
export interface Motion {
	readonly finished: Promise<void>
	cancel(): void
}

export const NO_MOTION: Motion = {
	finished: Promise.resolve(),
	cancel() {
		/* Nothing runs. */
	}
}

/**
 * Animates `element` with the Web Animations API. The end state stays until `cancel`. Where the DOM
 * has no `animate`, the motion ends at once.
 */
export function animateElement(
	element: HTMLElement,
	keyframes: Keyframe[],
	timing: Timing
): Motion {
	if (typeof element.animate !== 'function') return NO_MOTION
	const animation = element.animate(keyframes, {
		duration: timing.duration,
		easing: timing.easing,
		fill: 'forwards'
	})
	return {
		finished: animation.finished.then(
			() => undefined,
			() => undefined
		),
		cancel() {
			animation.cancel()
		}
	}
}
