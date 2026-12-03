/** A CSS transition. `easing` is any CSS timing function. */
export interface Transition {
	/** Duration in milliseconds. */
	duration?: number
	easing?: string
}

/** A transition that starts after `delay` milliseconds. */
export interface DelayedTransition extends Transition {
	delay?: number
}

/** A number is the duration. An object sets the duration and the easing. */
export type DurationOrTransition = number | Transition

/** The timing of each built-in animation. Each value is optional. */
export interface AnimationParts {
	/** Items that move away to make room, and the growth of the target container. */
	siblingShift?: DurationOrTransition
	/** Size change of the ghost between containers. */
	ghostResize?: DurationOrTransition
	/** Scale of the ghost when the drag starts and ends. */
	ghostLift?: DurationOrTransition
	/** Flight of the ghost to the target when the item drops. */
	drop?: DurationOrTransition
	/** Flight of the ghost to its start place when the drag is cancelled. */
	return?: DurationOrTransition
	/** Collapse of the source slot when the item drops into another container. */
	slotCollapse?: DurationOrTransition
	/** Default for animations of the layout that the adapter changes. */
	layout?: DurationOrTransition
	/** Flight of the ghost for each key press of the keyboard sensor. */
	keyboardFlight?: DurationOrTransition
}

/**
 * An object sets the parts one by one. A number sets the duration of every part. `false` turns
 * every animation off.
 */
export type AnimationConfig = number | false | AnimationParts

interface Resolved {
	duration: number
	easing: string
}

export interface ResolvedAnimationConfig {
	siblingShift: Resolved
	ghostResize: Resolved
	ghostLift: Resolved
	drop: Resolved
	return: Resolved
	slotCollapse: Resolved
	layout: Resolved
	keyboardFlight: Resolved
	/** `true` when the animations are off, with `false` or with the reduced motion setting. */
	off: boolean
}

export const DEFAULT_ANIMATION_CONFIG: ResolvedAnimationConfig = {
	siblingShift: { duration: 200, easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)' },
	ghostResize: { duration: 150, easing: 'ease' },
	ghostLift: { duration: 200, easing: 'ease-out' },
	drop: { duration: 250, easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)' },
	return: { duration: 300, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' },
	slotCollapse: { duration: 250, easing: 'cubic-bezier(0.45, 0, 0.55, 1)' },
	layout: { duration: 300, easing: 'ease' },
	keyboardFlight: { duration: 150, easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)' },
	off: false
}

const PARTS = [
	'siblingShift',
	'ghostResize',
	'ghostLift',
	'drop',
	'return',
	'slotCollapse',
	'layout',
	'keyboardFlight'
] as const

/** Tells if the user asks the system for less motion. */
export function prefersReducedMotion(): boolean {
	return (
		typeof window !== 'undefined' &&
		typeof window.matchMedia === 'function' &&
		window.matchMedia('(prefers-reduced-motion: reduce)').matches
	)
}

function durationOr(value: DurationOrTransition | undefined, base: Resolved): Resolved {
	if (value === undefined) return base
	if (typeof value === 'number') return { duration: value, easing: base.easing }
	return { duration: value.duration ?? base.duration, easing: value.easing ?? base.easing }
}

/** Merges `config` over `base`. The default base is `DEFAULT_ANIMATION_CONFIG`. */
export function resolveAnimationConfig(
	config?: AnimationConfig,
	base: ResolvedAnimationConfig = DEFAULT_ANIMATION_CONFIG
): ResolvedAnimationConfig {
	const off = config === false || prefersReducedMotion()
	const result = { ...base, off }
	for (const part of PARTS) {
		const value =
			typeof config === 'object' ? config[part] : config === false ? undefined : config
		result[part] = durationOr(off ? 0 : value, base[part])
	}
	return result
}

/** The config after `setAnimation`: two objects merge, a number or `false` replaces. */
export function mergeAnimation(
	previous: AnimationConfig | undefined,
	next: AnimationConfig
): AnimationConfig {
	return typeof previous === 'object' && typeof next === 'object'
		? { ...previous, ...next }
		: next
}
