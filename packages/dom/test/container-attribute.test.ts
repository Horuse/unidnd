import { describe, expect, it } from 'bun:test'

import { DomDnd } from '../src/dnd'
import { DomItem } from '../src/entities'
import { list } from '../src/strategies/list'

function setup() {
	const dnd = new DomDnd()
	const element = document.createElement('div')
	document.body.append(element)
	return { dnd, element }
}

describe('container attribute', () => {
	it('marks the element, so auto scroll finds it', () => {
		const { dnd, element } = setup()
		dnd.addContainer({ id: 'main', element, strategy: list() })
		expect(element.dataset.unidndContainer).toBe('main')
		dnd.destroy()
	})

	it('removes the attribute with the container', () => {
		const { dnd, element } = setup()
		const container = dnd.addContainer({ id: 'main', element, strategy: list() })
		dnd.removeContainer(container)
		expect('unidndContainer' in element.dataset).toBe(false)
		dnd.destroy()
	})

	it('keeps an attribute that the adapter already set', () => {
		const { dnd, element } = setup()
		element.dataset.unidndContainer = 'from-adapter'
		const container = dnd.addContainer({ id: 'main', element, strategy: list() })
		expect(element.dataset.unidndContainer).toBe('from-adapter')
		dnd.removeContainer(container)
		expect(element.dataset.unidndContainer).toBe('from-adapter')
		dnd.destroy()
	})
})

function item() {
	const { dnd, element } = setup()
	const container = dnd.addContainer({ id: 'main', element, strategy: list() })
	const slot = document.createElement('div')
	const content = document.createElement('div')
	slot.append(content)
	element.append(slot)
	return { dnd, container, content, slot }
}

describe('item attribute', () => {
	it('marks the content element and removes the mark with the item', () => {
		const { dnd, container, content, slot } = item()
		const remove = dnd.addItem(container, new DomItem({ id: 'a', element: slot, index: 0 }))
		expect(content.dataset.unidndItem).toBe('a')
		remove()
		expect('unidndItem' in content.dataset).toBe(false)
		dnd.destroy()
	})

	it('keeps an attribute that the adapter already set', () => {
		const { dnd, container, content, slot } = item()
		content.dataset.unidndItem = 'from-adapter'
		const remove = dnd.addItem(container, new DomItem({ id: 'a', element: slot, index: 0 }))
		remove()
		expect(content.dataset.unidndItem).toBe('from-adapter')
		dnd.destroy()
	})
})
