import { canUseDom } from './measure'

export type GuardedProperty =
	| 'transform'
	| 'transition'
	| 'opacity'
	| 'paddingBottom'
	| 'paddingRight'
	| 'overflow'
	| 'flexShrink'
	| 'position'
	| 'zIndex'
	| 'width'
	| 'height'
	| 'marginRight'
	| 'marginBottom'

interface Saved {
	element: HTMLElement
	property: GuardedProperty
	value: string
}

/** Writes inline styles and puts the first value back when it ends. */
export class StyleGuard {
	#saved: Saved[] = []

	set(element: HTMLElement, property: GuardedProperty, value: string): void {
		this.#remember(element, property)
		element.style[property] = value
	}

	/** The value that `element` had before the first `set`. Empty when `set` did not run. */
	original(element: HTMLElement, property: GuardedProperty): string {
		return this.#find(element, property)?.value ?? ''
	}

	/**
	 * Puts the first values back. A transition ends first, so the element does not animate back.
	 * The transition returns one frame later.
	 */
	restore(): void {
		const saved = this.#saved
		this.#saved = []
		for (const s of saved) if (s.property === 'transition') s.element.style.transition = 'none'
		for (const s of saved)
			if (s.property !== 'transition') s.element.style[s.property] = s.value
		if (saved.length === 0 || !canUseDom()) return
		requestAnimationFrame(() => {
			for (const s of saved)
				if (s.property === 'transition') s.element.style.transition = s.value
		})
	}

	#find(element: HTMLElement, property: GuardedProperty): Saved | undefined {
		return this.#saved.find((s) => s.element === element && s.property === property)
	}

	#remember(element: HTMLElement, property: GuardedProperty): void {
		if (this.#find(element, property)) return
		this.#saved.push({ element, property, value: element.style[property] })
	}
}
