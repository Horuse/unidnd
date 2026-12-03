import type { DelayedTransition, Transition } from '../animation/config'
import { type PreviewMode, type PreviewTiming, showPreview } from '../animation/preview'
import type { Mount } from '../visuals'

/** The timing of the box that shows the drop place. */
export interface FadePlaceholderOptions {
	/** The box when it appears. `delay` is a wait before it appears. The default is 300 ms. */
	show?: DelayedTransition
	/** The box when it goes away. `delay` is a wait before it is removed. The default is 200 ms. */
	hide?: DelayedTransition
}

export interface SlidePlaceholderOptions extends FadePlaceholderOptions {
	/** The move of the box from target to target. The default is 180 ms. */
	slide?: Transition
}

function timing(mode: PreviewMode, options: SlidePlaceholderOptions, off: boolean): PreviewTiming {
	const zero = (value: number) => (off ? 0 : value)
	return {
		mode,
		slide: {
			duration: zero(options.slide?.duration ?? 180),
			easing: options.slide?.easing ?? 'ease'
		},
		show: {
			delay: zero(options.show?.delay ?? 300),
			duration: zero(options.show?.duration ?? 200),
			easing: options.show?.easing ?? 'ease'
		},
		hide: {
			delay: zero(options.hide?.delay ?? 200),
			duration: zero(options.hide?.duration ?? 200),
			easing: options.hide?.easing ?? 'ease'
		}
	}
}

function placeholder(mode: PreviewMode, options: SlidePlaceholderOptions): Mount {
	return ({ operation, config, dragged, containers }) =>
		showPreview(
			operation,
			() => timing(mode, options, config().off),
			dragged?.content,
			containers
		)
}

/**
 * Shows a box for each target. The box fades in and scales. The `delay` of `show` prevents flicker
 * when the pointer crosses targets fast. This is the default placeholder.
 */
export function fadePlaceholder(options: FadePlaceholderOptions = {}): Mount {
	return placeholder('fade', options)
}

/** Shows one box that moves from target to target. */
export function slidePlaceholder(options: SlidePlaceholderOptions = {}): Mount {
	return placeholder('slide', options)
}
