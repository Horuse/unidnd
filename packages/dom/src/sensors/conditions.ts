import type { Point } from '@unidnd/core'

export interface ActivationState {
	start: Point
	current: Point
	elapsed: number
}

export type ConditionResult = 'satisfied' | 'pending' | 'aborted'

/** Decides when a pointer press becomes a drag. */
export interface StartCondition {
	evaluate(state: ActivationState): ConditionResult
	/** Time in ms after which the condition can become satisfied without a move, or `null`. */
	readonly delay: number | null
}

function moved(state: ActivationState): number {
	return Math.hypot(state.current.x - state.start.x, state.current.y - state.start.y)
}

/** Starts the drag after the pointer moves `value` px. Aborts after `tolerance` px when set. */
export function distance(value: number, tolerance?: number): StartCondition {
	return {
		delay: null,
		evaluate(state) {
			const d = moved(state)
			if (tolerance !== undefined && d > tolerance) return 'aborted'
			return d >= value ? 'satisfied' : 'pending'
		}
	}
}

/** Starts the drag after `value` ms. Aborts when the pointer moves more than `tolerance` px. */
export function delay(value: number, tolerance?: number): StartCondition {
	return {
		delay: value,
		evaluate(state) {
			if (tolerance !== undefined && moved(state) > tolerance) return 'aborted'
			return state.elapsed >= value ? 'satisfied' : 'pending'
		}
	}
}
