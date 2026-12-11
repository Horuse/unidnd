import type { DragOperation, Rect } from '@unidnd/core'
import { effect } from '@unidnd/core'

import type { ResolvedAnimationConfig } from './animation/config'
import { DEFAULT_ANIMATION_CONFIG } from './animation/config'
import { forceReflow } from './measure'

function timing({ duration, easing }: { duration: number; easing: string }): string {
	return `${duration}ms ${easing}`
}

/** The `clip-path` that cuts the part of `ghost` outside `clip`. The lift scale is included. */
function insetFor(ghost: HTMLElement, rect: Rect, clip: Rect): string {
	const scale = Number.parseFloat(getComputedStyle(ghost).scale) || 1
	const cx = rect.x + rect.width / 2
	const cy = rect.y + rect.height / 2
	const local = (edge: number, center: number) => (edge - center) / scale
	const top = Math.max(0, local(clip.y, cy) + rect.height / 2)
	const left = Math.max(0, local(clip.x, cx) + rect.width / 2)
	const bottom = Math.max(0, rect.height / 2 - local(clip.y + clip.height, cy))
	const right = Math.max(0, rect.width / 2 - local(clip.x + clip.width, cx))
	return `inset(${top}px ${right}px ${bottom}px ${left}px)`
}

/**
 * Shows a copy of the dragged element that follows the operation. Returns a function that removes
 * it.
 */
export function cloneGhost(
	operation: DragOperation,
	source: HTMLElement,
	config: ResolvedAnimationConfig = DEFAULT_ANIMATION_CONFIG
): () => void {
	const ghost = document.createElement('div')
	ghost.className = 'unidnd-ghost'
	ghost.setAttribute('aria-hidden', 'true')
	Object.assign(ghost.style, {
		position: 'fixed',
		left: '0px',
		top: '0px',
		margin: '0',
		pointerEvents: 'none',
		zIndex: '9999',
		boxSizing: 'border-box'
	})
	ghost.style.setProperty('--unidnd-resize', timing(config.ghostResize))
	ghost.style.setProperty('--unidnd-lift', timing(config.ghostLift))
	const copy = source.cloneNode(true)
	if (copy instanceof HTMLElement) {
		copy.style.boxSizing = 'border-box'
		copy.style.width = '100%'
		copy.style.height = '100%'
		copy.style.margin = '0'
		copy.style.position = 'static'
		copy.style.inset = 'auto'
		copy.style.opacity = '1'
		copy.style.transform = 'none'
		copy.removeAttribute('id')
	}
	ghost.append(copy)
	document.body.append(ghost)
	forceReflow(ghost)
	ghost.dataset.status = 'dragging'

	const stop = effect(() => {
		const p = operation.position.value
		const size = operation.size.value
		ghost.dataset.status = operation.status.value
		ghost.style.translate = `${p.x}px ${p.y}px`
		ghost.style.width = `${size.width}px`
		ghost.style.height = `${size.height}px`
		const clip = operation.clip.value
		ghost.style.clipPath = clip ? insetFor(ghost, { ...p, ...size }, clip) : ''
		return undefined
	})
	return () => {
		stop()
		ghost.remove()
	}
}
