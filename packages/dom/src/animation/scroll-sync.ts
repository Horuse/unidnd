import type { Point, Rect } from '@unidnd/core'

import type { Tween } from '../animate'
import { animateFrames } from '../animate'
import type { Easing } from '../easing'

export type ScrollDirection = 'vertical' | 'horizontal'

export interface ScrollTarget {
	container: HTMLElement
	direction: ScrollDirection
}

/** A flight of the ghost in which a container scrolls at the same time. */
export interface ScrollPlan {
	duration: number
	/** Moves the scroll position and the ghost for `eased` in 0..1. */
	update(eased: number): void
	/** Sets the exact end state from the live target rect. */
	finalize(): void
}

const SCROLL_SPEED = 1800
const MIN_DURATION = 400
const MAX_DURATION = 1500

function overflows(value: string): boolean {
	return value === 'auto' || value === 'scroll' || value === 'overlay'
}

function scrollsY(element: HTMLElement, style: CSSStyleDeclaration): boolean {
	return overflows(style.overflowY) && element.scrollHeight > element.clientHeight
}

function scrollsX(element: HTMLElement, style: CSSStyleDeclaration): boolean {
	return overflows(style.overflowX) && element.scrollWidth > element.clientWidth
}

/**
 * Finds the nearest scrollable element, from `start` upward, in which `rect` is outside the visible
 * area minus `padding`. Returns `null` when `rect` is visible in every scrollable parent.
 */
export function findScrollTarget(start: HTMLElement, rect: Rect, padding = 0): ScrollTarget | null {
	for (let el: HTMLElement | null = start; el; el = el.parentElement) {
		const style = getComputedStyle(el)
		const box = el.getBoundingClientRect()
		if (
			scrollsY(el, style) &&
			(rect.y < box.top + padding || rect.y + rect.height > box.bottom - padding)
		) {
			return { container: el, direction: 'vertical' }
		}
		if (
			scrollsX(el, style) &&
			(rect.x < box.left + padding || rect.x + rect.width > box.right - padding)
		) {
			return { container: el, direction: 'horizontal' }
		}
	}
	return null
}

function getScroll(container: HTMLElement, direction: ScrollDirection): number {
	return direction === 'vertical' ? container.scrollTop : container.scrollLeft
}

function setScroll(container: HTMLElement, direction: ScrollDirection, value: number): void {
	if (direction === 'vertical') container.scrollTop = value
	else container.scrollLeft = value
}

/** The distance in px that `planScrollFlight` scrolls to show `rect`. It is never negative. */
export function scrollDistance(target: ScrollTarget, rect: Rect, padding: number): number {
	const { container, direction } = target
	const vertical = direction === 'vertical'
	const box = container.getBoundingClientRect()
	const boxStart = (vertical ? box.top : box.left) + padding
	const boxEnd = (vertical ? box.bottom : box.right) - padding
	const rectStart = vertical ? rect.y : rect.x
	const rectEnd = rectStart + (vertical ? rect.height : rect.width)
	if (rectStart < boxStart) return boxStart - rectStart
	if (rectEnd > boxEnd) return rectEnd - boxEnd
	return 0
}

/** Plans a flight to `rect` for a drop or a return. The scroll time depends on the distance. */
export function planScrollFlight(args: {
	target: ScrollTarget
	/** Rect of the destination in viewport space, now. */
	rect: Rect
	from: Point
	padding: number
	setGhost: (p: Point) => void
	/** Reads the destination rect after the scroll. */
	live: () => Rect
}): ScrollPlan {
	const { target, rect, from, padding, setGhost, live } = args
	const { container, direction } = target
	const vertical = direction === 'vertical'
	const box = container.getBoundingClientRect()
	const start = getScroll(container, direction)

	const boxStart = (vertical ? box.top : box.left) + padding
	const boxEnd = (vertical ? box.bottom : box.right) - padding
	const rectStart = vertical ? rect.y : rect.x
	const rectEnd = rectStart + (vertical ? rect.height : rect.width)

	let wanted = start
	if (rectStart < boxStart) wanted = start - (boxStart - rectStart)
	else if (rectEnd > boxEnd) wanted = start + (rectEnd - boxEnd)
	const delta = Math.max(0, wanted) - start

	const duration = Math.max(
		MIN_DURATION,
		Math.min(MAX_DURATION, (Math.abs(delta) / SCROLL_SPEED) * 1000)
	)
	const offset = { x: from.x - rect.x, y: from.y - rect.y }
	let applied = 0
	const scrollTo = (amount: number) => {
		setScroll(container, direction, getScroll(container, direction) + amount - applied)
		applied = amount
	}
	return {
		duration,
		update(eased) {
			scrollTo(delta * eased)
			const now = live()
			setGhost({ x: now.x + offset.x * (1 - eased), y: now.y + offset.y * (1 - eased) })
		},
		finalize() {
			scrollTo(delta)
			const now = live()
			setGhost({ x: now.x, y: now.y })
		}
	}
}

/**
 * Plans a keyboard flight. The ghost goes to the edge of the visible area when the target is
 * outside it, and the container scrolls by the same distance.
 */
export function planKeyboardFlight(args: {
	target: ScrollTarget
	rect: Rect
	ghost: { x: number; y: number; width: number; height: number }
	padding: number
	setGhost: (p: Point) => void
	live: () => Rect
}): ScrollPlan & { moves: boolean } {
	const { target, rect, ghost, padding, setGhost, live } = args
	const { container, direction } = target
	const vertical = direction === 'vertical'
	const box = container.getBoundingClientRect()
	const start = getScroll(container, direction)
	const from: Point = { x: ghost.x, y: ghost.y }

	let delta = 0
	let final: Point = { x: rect.x, y: rect.y }
	if (vertical) {
		const top = box.top + padding
		const bottom = box.bottom - padding
		if (rect.y < top) {
			final = { x: rect.x, y: top }
			delta = rect.y - top
		} else if (rect.y + ghost.height > bottom) {
			final = { x: rect.x, y: bottom - ghost.height }
			delta = rect.y + ghost.height - bottom
		}
	} else {
		const left = box.left + padding
		const right = box.right - padding
		if (rect.x < left) {
			final = { x: left, y: rect.y }
			delta = rect.x - left
		} else if (rect.x + ghost.width > right) {
			final = { x: right - ghost.width, y: rect.y }
			delta = rect.x + ghost.width - right
		}
	}

	return {
		moves: delta !== 0,
		duration: 0,
		update(eased) {
			setScroll(container, direction, start + delta * eased)
			setGhost({
				x: from.x + (final.x - from.x) * eased,
				y: from.y + (final.y - from.y) * eased
			})
		},
		finalize() {
			setScroll(container, direction, start + delta)
			const now = live()
			setGhost({ x: now.x, y: now.y })
		}
	}
}

/** Runs `plan` for `duration` ms with `easing`. */
export function runPlan(plan: ScrollPlan, duration: number, easing: Easing): Tween {
	return animateFrames(
		duration,
		easing,
		(eased) => {
			plan.update(eased)
		},
		() => {
			plan.finalize()
		}
	)
}
