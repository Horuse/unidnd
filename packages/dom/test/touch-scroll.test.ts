import { afterEach, describe, expect, it } from 'bun:test'

import { scrollableParent } from '../src/scroll/touch-scroll'

afterEach(() => {
	document.body.innerHTML = ''
})

function scroller(overflow: 'x' | 'y', size: { scroll: number; client: number }): HTMLElement {
	const element = document.createElement('div')
	element.style.overflowX = overflow === 'x' ? 'auto' : 'visible'
	element.style.overflowY = overflow === 'y' ? 'auto' : 'visible'
	const [scrollKey, clientKey] =
		overflow === 'x'
			? (['scrollWidth', 'clientWidth'] as const)
			: (['scrollHeight', 'clientHeight'] as const)
	Object.defineProperty(element, scrollKey, { value: size.scroll })
	Object.defineProperty(element, clientKey, { value: size.client })
	return element
}

describe('the container that a finger scrolls', () => {
	it('takes the parent that scrolls on the axis of the gesture', () => {
		const carousel = scroller('x', { scroll: 900, client: 300 })
		const list = scroller('y', { scroll: 900, client: 300 })
		const item = document.createElement('div')
		carousel.append(item)
		list.append(carousel)
		document.body.append(list)
		expect(scrollableParent(item, 'y')).toBe(list)
		expect(scrollableParent(item, 'x')).toBe(carousel)
	})

	it('skips a parent that has the overflow style but nothing to scroll', () => {
		const empty = scroller('y', { scroll: 300, client: 300 })
		const item = document.createElement('div')
		empty.append(item)
		document.body.append(empty)
		expect(scrollableParent(item, 'y')).toBe(document.scrollingElement)
	})
})
