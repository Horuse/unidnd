import type { DragOperation, Rect } from '@unidnd/core'
import { effect } from '@unidnd/core'

import type { DomContainer } from '../entities'
import { forceReflow } from '../measure'
import type { DelayedTransition, Transition } from './config'

/** Time without a scroll event after which the sliding box moves with a transition again. */
const SCROLL_IDLE = 120

export type PreviewMode = 'slide' | 'fade'

/** The timing of the placeholder. */
export interface PreviewTiming {
	mode: PreviewMode
	/** The move of the box in `slide` mode. */
	slide: Required<Transition>
	show: Required<DelayedTransition>
	hide: Required<DelayedTransition>
}

interface Box {
	element: HTMLElement
	showTimer: ReturnType<typeof setTimeout> | null
	removeTimer: ReturnType<typeof setTimeout> | null
}

/**
 * Shows the placeholder of the drop target. In `slide` mode, one box moves between targets. In
 * `fade` mode, each target gets its own box. Returns a function that removes the boxes.
 */
export function showPreview(
	operation: DragOperation,
	preview: () => PreviewTiming,
	source?: HTMLElement,
	containers?: ReadonlyMap<string, DomContainer>
): () => void {
	const radius = radiusOf(source)
	const clip = (box: HTMLElement, rect: Rect, containerId: string) => {
		const container = containers?.get(containerId)
		clipToContainer(box, rect, container?.ready() ? container.element : undefined)
	}
	return preview().mode === 'slide'
		? showSlidingPreview(operation, preview, radius, clip)
		: showFadingPreview(operation, preview, radius, clip)
}

type Clip = (box: HTMLElement, rect: Rect, containerId: string) => void

function clips(element: HTMLElement): boolean {
	const style = getComputedStyle(element)
	return style.overflowX !== 'visible' || style.overflowY !== 'visible'
}

/** Cuts the part of the box that is outside a container that clips its content. */
function clipToContainer(box: HTMLElement, rect: Rect, container: HTMLElement | undefined): void {
	if (!container || !clips(container)) {
		box.style.clipPath = ''
		return
	}
	const bounds = container.getBoundingClientRect()
	const top = Math.max(0, bounds.top - rect.y)
	const left = Math.max(0, bounds.left - rect.x)
	const bottom = Math.max(0, rect.y + rect.height - bounds.bottom)
	const right = Math.max(0, rect.x + rect.width - bounds.right)
	box.style.clipPath =
		top || left || bottom || right ? `inset(${top}px ${right}px ${bottom}px ${left}px)` : ''
}

/** Reads the corner radius of the dragged block, so the placeholder has the same shape. */
function radiusOf(source: HTMLElement | undefined): string | null {
	for (let el: Element | null | undefined = source, depth = 0; el && depth < 3; depth++) {
		const radius = getComputedStyle(el).borderRadius
		if (radius !== '' && radius !== '0px') return radius
		el = el.firstElementChild
	}
	return null
}

function styleBox(box: HTMLElement, radius: string | null): void {
	if (radius) box.style.setProperty('--unidnd-radius', radius)
}

function place(element: HTMLElement, rect: Rect): void {
	element.style.translate = `${rect.x}px ${rect.y}px`
	element.style.width = `${rect.width}px`
	element.style.height = `${rect.height}px`
}

function showSlidingPreview(
	operation: DragOperation,
	preview: () => PreviewTiming,
	radius: string | null,
	clip: Clip
): () => void {
	let element: HTMLElement | null = null
	let removeTimer: ReturnType<typeof setTimeout> | null = null

	const transitions = () => {
		const { slide, show } = preview()
		const move = `${slide.duration}ms ${slide.easing}`
		return `translate ${move}, width ${move}, height ${move}, opacity ${show.duration}ms ${show.easing}`
	}

	const create = (rect: Rect): HTMLElement => {
		const box = document.createElement('div')
		box.className = 'unidnd-placeholder'
		box.setAttribute('aria-hidden', 'true')
		styleBox(box, radius)
		Object.assign(box.style, {
			position: 'fixed',
			left: '0px',
			top: '0px',
			pointerEvents: 'none',
			zIndex: '9997',
			boxSizing: 'border-box',
			opacity: '0',
			transition: 'none'
		})
		place(box, rect)
		clip(box, rect, operation.over.peek()?.containerId ?? '')
		document.body.append(box)
		forceReflow(box)
		box.style.transition = transitions()
		box.style.opacity = '1'
		return box
	}

	const cancelRemoval = () => {
		if (removeTimer) clearTimeout(removeTimer)
		removeTimer = null
	}

	let idleTimer: ReturnType<typeof setTimeout> | null = null
	const onScroll = () => {
		if (element) element.style.transition = 'none'
		if (idleTimer) clearTimeout(idleTimer)
		idleTimer = setTimeout(() => {
			idleTimer = null
			if (element) element.style.transition = transitions()
		}, SCROLL_IDLE)
	}
	window.addEventListener('scroll', onScroll, { capture: true, passive: true })

	const stop = effect(() => {
		const placed = operation.placement.value
		const over = operation.over.value
		if (!placed || !over) {
			if (element && !removeTimer) {
				const box = element
				box.style.opacity = '0'
				removeTimer = setTimeout(() => {
					box.remove()
					if (element === box) element = null
					removeTimer = null
				}, preview().hide.duration)
			}
			return undefined
		}
		cancelRemoval()
		element ??= create(placed.rect)
		if (idleTimer) element.style.transition = 'none'
		element.dataset.container = over.containerId
		element.style.opacity = '1'
		place(element, placed.rect)
		clip(element, placed.rect, over.containerId)
		return undefined
	})

	return () => {
		stop()
		cancelRemoval()
		window.removeEventListener('scroll', onScroll, { capture: true })
		if (idleTimer) clearTimeout(idleTimer)
		element?.remove()
		element = null
	}
}

/**
 * Shows a box for each target, as in a layout where each slot owns a preview. When the target
 * changes, the old box fades out and the new box appears after `preview.show.delay`. The first box
 * of a drag and the box of a drop appear without the delay.
 */
function showFadingPreview(
	operation: DragOperation,
	preview: () => PreviewTiming,
	radius: string | null,
	clip: Clip
): () => void {
	let current: Box | null = null
	let currentKey: string | null = null
	let skip = true
	const boxes = new Set<Box>()

	const outTransition = () => {
		const { duration, easing } = preview().hide
		return `opacity ${duration}ms ${easing}, scale ${duration}ms ${easing}`
	}
	const inTransition = () => {
		const { duration, easing } = preview().show
		return `opacity ${duration}ms ${easing}, scale ${duration}ms ${easing}`
	}

	const create = (rect: Rect, containerId: string): Box => {
		const element = document.createElement('div')
		element.className = 'unidnd-placeholder'
		element.dataset.container = containerId
		element.setAttribute('aria-hidden', 'true')
		styleBox(element, radius)
		Object.assign(element.style, {
			position: 'fixed',
			left: '0px',
			top: '0px',
			pointerEvents: 'none',
			zIndex: '9997',
			boxSizing: 'border-box',
			opacity: '0',
			scale: '0.5',
			transition: outTransition()
		})
		const box: Box = { element, showTimer: null, removeTimer: null }
		place(element, rect)
		clip(element, rect, containerId)
		document.body.append(element)
		boxes.add(box)
		return box
	}

	const reveal = (box: Box) => {
		box.element.style.transition = inTransition()
		box.element.style.opacity = '1'
		box.element.style.scale = '1'
	}

	const show = (box: Box) => {
		if (skip) {
			box.element.style.transition = 'none'
			box.element.style.opacity = '1'
			box.element.style.scale = '1'
			requestAnimationFrame(() => {
				box.element.style.transition = inTransition()
			})
			return
		}
		box.showTimer = setTimeout(() => {
			box.showTimer = null
			reveal(box)
		}, preview().show.delay)
	}

	const remove = (box: Box) => {
		if (box.showTimer) clearTimeout(box.showTimer)
		if (box.removeTimer) clearTimeout(box.removeTimer)
		box.element.remove()
		boxes.delete(box)
	}

	const hide = (box: Box) => {
		if (box.showTimer) {
			clearTimeout(box.showTimer)
			box.showTimer = null
		}
		box.element.style.transition = outTransition()
		box.element.style.opacity = '0'
		box.element.style.scale = '0.5'
		const { delay, duration } = preview().hide
		box.removeTimer = setTimeout(
			() => {
				remove(box)
			},
			Math.max(delay, duration)
		)
	}

	const stop = effect(() => {
		const placed = operation.placement.value
		const over = operation.over.value
		const status = operation.status.value
		if (status === 'dropping') skip = true

		const key = placed && over ? over.containerId + JSON.stringify(over.target) : null
		if (key !== currentKey) {
			if (current) hide(current)
			current = null
			currentKey = key
			if (placed && key) {
				current = create(placed.rect, over?.containerId ?? '')
				show(current)
				if (skip && status === 'dragging') {
					requestAnimationFrame(() => {
						skip = false
					})
				}
			}
		} else if (current && placed) {
			place(current.element, placed.rect)
			clip(current.element, placed.rect, over?.containerId ?? '')
		}
		return undefined
	})

	return () => {
		stop()
		for (const box of [...boxes]) remove(box)
	}
}
