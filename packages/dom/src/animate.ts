import type { Point } from '@unidnd/core'

import type { Easing } from './easing'

export interface Tween {
	readonly finished: Promise<void>
	cancel(): void
}

/**
 * Calls `update` each frame with the eased progress from 0 to 1. Calls `done` after the last frame.
 * `cancel` stops the frames, skips `done`, and resolves `finished`.
 */
export function animateFrames(
	duration: number,
	easing: Easing,
	update: (progress: number) => void,
	done?: () => void
): Tween {
	let cancelled = false
	let frame = 0
	let finish: (() => void) | undefined
	const finished = new Promise<void>((resolve) => {
		finish = resolve
		if (duration <= 0) {
			update(1)
			done?.()
			resolve()
			return
		}
		const start = performance.now()
		const step = (now: number) => {
			if (cancelled) return
			const t = Math.min((now - start) / duration, 1)
			update(easing(t))
			if (t < 1) {
				frame = requestAnimationFrame(step)
				return
			}
			done?.()
			resolve()
		}
		frame = requestAnimationFrame(step)
	})
	return {
		finished,
		cancel() {
			cancelled = true
			cancelAnimationFrame(frame)
			finish?.()
		}
	}
}

/**
 * Calls `update` each frame with a point between `from` and `to()`. `to` is read each frame, so the
 * end point can move while the tween runs.
 */
export function tweenPoint(
	from: Point,
	to: () => Point,
	duration: number,
	easing: Easing,
	update: (p: Point) => void
): Tween {
	return animateFrames(duration, easing, (e) => {
		const end = to()
		update({ x: from.x + (end.x - from.x) * e, y: from.y + (end.y - from.y) * e })
	})
}
