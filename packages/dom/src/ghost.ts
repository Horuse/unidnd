import type { DragOperation } from '@unidnd/core'
import { effect } from '@unidnd/core'

import type { ResolvedAnimationConfig } from './animation/config'
import { DEFAULT_ANIMATION_CONFIG } from './animation/config'
import { forceReflow } from './measure'

function timing({ duration, easing }: { duration: number; easing: string }): string {
	return `${duration}ms ${easing}`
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
		return undefined
	})
	return () => {
		stop()
		ghost.remove()
	}
}
